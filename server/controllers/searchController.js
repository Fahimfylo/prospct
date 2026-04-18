const contacts_v5 = require("../models/Contacts");
const FilterMetadata = require("../models/FilterMetadata");
const SharedSearch = require("../models/SharedSearch");
const SavedItem = require("../models/SavedItem");
const SavedContacts = require("../models/SavedContacts");
const redisClient = require("../redisClient");
const esClient = require("../config/elasticsearch");

const { executeSearch } = require("../services/searchService");
const { exportContactsToCsv } = require("../services/exportService");
const { generateCacheKey } = require("../utils/searchQueryBuilder");

const searchController = {
  // --- Main search ---
  search: async (req, res) => {
    try {
      // Multi-tenant: use workspace owner for saved items and cache scoping
      const userId = req.workspaceOwner;
      const { filters = {}, excludedFilters = {} } = req.body;
      const debugMode = req.query?.debug === "1";
      const forceRefresh = req.query?.refresh === "1" || req.query?.noCache === "1";
      const page = filters?.currentPage || 1;
      const limit = filters?.limit || 25;
      const cacheKey = generateCacheKey(userId, filters, excludedFilters);
      if (!debugMode && !forceRefresh) {
        const cached = await redisClient.get(cacheKey).catch(() => null);
        if (cached) {
          ////console.log(`⚡ [CACHE HIT] page=${page} | key=${cacheKey.slice(0, 60)}...`);
          return res.status(200).json(JSON.parse(cached));
        }
      }

      // 2. BUILD ELASTICSEARCH QUERY
      const must = [];
      const filter = [];

      const toProperCase = (v) =>
        String(v).replace(/\b\w/g, (c) => c.toUpperCase());
      const toLower = (v) => String(v).toLowerCase();

      // DYNAMIC FILTER CONFIGURATION
      const fieldConfig = {
        countries: { type: "keyword", transform: toProperCase },
        emailStatus: { type: "keyword", transform: toProperCase },
        gender: { type: "keyword", transform: toProperCase },
        city: { type: "wildcard" }, // Partial match
        zip: { type: "wildcard" }, // Partial match
        seniority: { type: "keyword", transform: toLower },
        industry: { type: "keyword", transform: toLower },
        jobTitle: { type: "match_phrase", arrayMode: "should" },
        organizationName: { type: "match_phrase_prefix" },
        organization_name: { type: "match_phrase_prefix" },
        personName: { type: "match_phrase_prefix" },
        person_name: { type: "match_phrase_prefix" },
        // Enrich-specific fields
        // Email and LinkedIn are stored as raw strings; wildcard matching works more reliably.
        personEmail: { type: "wildcard" },
        person_email: { type: "wildcard" },
        personLinkedinUrl: { type: "wildcard" },
        person_linkedin_url: { type: "wildcard" },
        organizationLinkedinUrl: { type: "wildcard" },
        organization_linkedin_url: { type: "wildcard" },
        revenueThousands: { type: "range" },
        revenueRange: {
          type: "range",
          esField: "revenueThousands",
          divider: 1000,
        },
        employeeRange: {
          type: "range",
          esField: "organization_num_current_employees",
          divider: 1,
        },
      };

      Object.entries(filters).forEach(([key, values]) => {
        const config = fieldConfig[key];
        if (!config || !values) return;

        const validValues = (Array.isArray(values) ? values : [values]).filter(
          (v) => v !== undefined && v !== null && String(v).trim() !== "",
        );
        if (validValues.length === 0) return;

        switch (config.type) {
          case "keyword": {
            const processed = config.transform
              ? validValues.map(config.transform)
              : validValues;
            filter.push({ terms: { [`${key}.keyword`]: processed } });
            break;
          }
          case "match_phrase": {
            if (config.arrayMode === "should") {
              must.push({
                bool: {
                  should: validValues.map((v) => ({
                    match_phrase: { [key]: v },
                  })),
                  minimum_should_match: 1,
                },
              });
            }
            break;
          }
          case "match_phrase_prefix": {
            if (validValues[0].length > 2) {
              must.push({ match_phrase_prefix: { [key]: validValues[0] } });
            }
            break;
          }
          case "range": {
            const esFieldName = config.esField || key;
            const divider = config.divider || 1;
            const rangeQueries = validValues
              .map((range) => {
                if (typeof range === "object") {
                  const rParams = {};
                  if (range.gte != null)
                    rParams.gte = Number(range.gte) / divider;
                  if (range.lte != null)
                    rParams.lte = Number(range.lte) / divider;
                  if (range.gt != null) rParams.gt = Number(range.gt) / divider;
                  if (range.lt != null) rParams.lt = Number(range.lt) / divider;
                  return { range: { [esFieldName]: rParams } };
                } else {
                  const cleanStr = String(range)
                    .replace(/[\$,€£\s]/g, "")
                    .trim();

                  if (cleanStr.toUpperCase() === "UNKNOWN") {
                    // Direct keyword match since the data stores revenueRange string 'Unknown'
                    return { term: { [`${key}.keyword`]: "Unknown" } };
                  }

                  const rParams = {};
                  
                  // Handle "X and more" format (e.g., "10001andmore")
                  if (cleanStr.includes("andmore")) {
                    const numStr = cleanStr.replace("andmore", "");
                    rParams.gte = parseNumber(numStr) / divider;
                  }
                  // Handle "X-Y" format (e.g., "201-500")
                  else if (cleanStr.includes("-")) {
                    const parts = cleanStr.split("-").filter(p => p.trim());
                    if (parts.length === 2) {
                      const minVal = parseNumber(parts[0]);
                      const maxVal = parseNumber(parts[1]);
                      if (!Number.isNaN(minVal)) rParams.gte = minVal / divider;
                      if (!Number.isNaN(maxVal)) rParams.lte = maxVal / divider;
                    }
                  } else if (cleanStr.startsWith(">=")) {
                    rParams.gte = parseNumber(cleanStr.slice(2)) / divider;
                  } else if (cleanStr.startsWith("<=")) {
                    rParams.lte = parseNumber(cleanStr.slice(2)) / divider;
                  } else if (cleanStr.startsWith(">")) {
                    rParams.gt = parseNumber(cleanStr.slice(1)) / divider;
                  } else if (cleanStr.startsWith("<")) {
                    rParams.lt = parseNumber(cleanStr.slice(1)) / divider;
                  }

                  // Filter out any NaN values that might have squeaked by
                  Object.keys(rParams).forEach((k) => {
                    if (Number.isNaN(rParams[k])) {
                      delete rParams[k];
                    }
                  });

                  if (Object.keys(rParams).length > 0) {
                    // DEBUG logging for range parsing
                    if (key === "employeeRange") {
                      console.log(`[Range Parse] ${key}: "${range}" → ${JSON.stringify(rParams)}`);
                    }
                    return { range: { [esFieldName]: rParams } };
                  }
                  return null;
                }
              })
              .filter(Boolean); // Remove null queries

            if (rangeQueries.length > 0) {
              // DEBUG logging for combined range queries
              if (key === "employeeRange") {
                console.log(`[Range Query] ${key} - Combined ${rangeQueries.length} ranges with OR logic`);
              }
              filter.push({
                bool: { should: rangeQueries, minimum_should_match: 1 },
              });
            }
            break;
          }
          case "wildcard": {
            const wildcardQueries = validValues.flatMap((v) => {
              const queryValue = `*${v}*`;
              return [
                {
                  wildcard: {
                    [`${key}.keyword`]: {
                      value: queryValue,
                      case_insensitive: true,
                    },
                  },
                },
                {
                  wildcard: {
                    [key]: {
                      value: queryValue,
                      case_insensitive: true,
                    },
                  },
                },
              ];
            });
            filter.push({
              bool: { should: wildcardQueries, minimum_should_match: 1 },
            });
            break;
          }
        }
      });

      // 🔍 DEBUG 2: What ES query are we actually sending?
      const baseEsQuery = {
        bool: {
          must: must.length > 0 ? must : [{ match_all: {} }],
          filter,
        },
      };

      // DEBUG: Log if employeeRange is being filtered
      if (Object.keys(filters).includes("employeeRange")) {
        console.log("[Filter Debug] Employee Range Filter Query:", JSON.stringify(baseEsQuery, null, 2));
      }

      // fetch all saved contact IDs for this user (if any)
      const viewType = (filters.viewType || "total").toLowerCase();
      const savedItemDocs = await SavedItem.find({ userId: req.workspaceOwner }).select("contactId").lean();
      const savedContactsDocs = await SavedContacts.find({ userId: req.workspaceOwner }).select("contactId").lean();
      const savedContactIds = Array.from(
        new Set([
          ...savedItemDocs.map((item) => String(item.contactId)),
          ...savedContactsDocs.map((item) => String(item.contactId)),
        ]),
      );

      let effectiveQuery = baseEsQuery;
      if (viewType === "saved") {
        effectiveQuery = {
          bool: {
            ...baseEsQuery.bool,
            filter: [
              ...(baseEsQuery.bool.filter || []),
              { ids: { values: savedContactIds } },
            ],
          },
        };
      } else if (viewType === "new") {
        effectiveQuery = {
          bool: {
            ...baseEsQuery.bool,
            must_not: savedContactIds.length > 0 ? [{ ids: { values: savedContactIds } }] : [],
          },
        };
      }

      // 🔍 DEBUG 2: Outgoing ES Query Body
      // //console.log("🛠️ [DEBUG] Constructed ES Query:", JSON.stringify({ query: effectiveQuery }, null, 2));

      // ─── PAGINATION DEBUG ───────────────────────────────────────────────────
      ////console.log(`📄 [PAGINATION] currentPage=${filters.currentPage} → page=${page} | limit=${limit} | from=${(page - 1) * limit}`);
      ////console.log(`🔍 [FILTERS]    viewType=${filters.viewType} | filterClauses=${filter.length} | mustClauses=${must.length}`);
      // ───────────────────────────────────────────────────────────────────────

      let totalHits;
      if (viewType === "total") {
        const queryResult = await esClient.search({
          index: "contacts_search",
          track_total_hits: true,
          size: 0,
          query: baseEsQuery,
        });
        totalHits = queryResult.hits.total.value;
      } else {
        const totalResult = await esClient.count({
          index: "contacts_search",
          query: baseEsQuery,
        });
        totalHits = totalResult.count;
      }

      // 3. EXECUTE ELASTICSEARCH SEARCH
      const esResponse = await esClient.search({
        index: "contacts_search",
        from: (page - 1) * limit,
        size: limit,
        track_total_hits: true,
        query: effectiveQuery,
        _source: false,
      });

      const pageTotalHits = esResponse.hits.total.value;
      const esHits = esResponse.hits.hits;

      // 🔍 DEBUG 3: Intercept Incoming ES Response
      ////console.log(`🛠️ [DEBUG] ES Hits Found (page filtered): ${pageTotalHits}`);

      // ─── PAGINATION DEBUG ───────────────────────────────────────────────────
      ////console.log(`✅ [ES RESULT]  totalHits=${totalHits} | pageTotalHits=${pageTotalHits} | hitsOnPage=${esHits.length} | page=${page}`);
      // ───────────────────────────────────────────────────────────────────────

      if (esHits.length === 0) {
        //console.log("⚠️  [ES] 0 hits — filters may be too narrow or field mapping mismatch.");
        const savedCountBase = viewType === "saved" ? 0 : viewType === "new" ? 0 : 0;
        const newCountBase = viewType === "saved" ? 0 : totalHits;
        return res.status(200).json({
          results: [],
          counts: {
            total: totalHits,
            new: newCountBase,
            saved: savedCountBase,
            onPage: 0,
          },
          page,
        });
      }

      const esIds = esHits.map((hit) => hit._id);

      // 🔍 DEBUG 4: IDs we're fetching from MongoDB
      ////console.log("🔍 [4] Fetching from MongoDB with IDs (first 3):", esIds.slice(0, 3));

      // 4. HYBRID FETCH: Full profile + saved status from MongoDB
      const contacts = await contacts_v5.aggregate([
        { $match: { _id: { $in: esIds } } },
        {
          $lookup: {
            from: "savedcontacts",
            let: { contactId: "$\_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$contactId", "$$contactId"] },
                      { $eq: ["$userId", userId] },
                    ],
                  },
                },
              },
              { $limit: 1 },
            ],
            as: "saved_data",
          },
        },
        {
          $project: {
            _source: 1,
            is_saved: { $gt: [{ $size: "$saved_data" }, 0] },
          },
        },
        { $addFields: { __order: { $indexOfArray: [esIds, "$_id"] } } },
        { $sort: { __order: 1 } },
      ]);

      // ─── PAGINATION DEBUG ───────────────────────────────────────────────────
      //console.log(`📦 [MONGO]      returned ${contacts.length} docs for page ${page}`);
      // ───────────────────────────────────────────────────────────────────────


      let savedCount = 0;
      let newCount = 0;

      if (viewType === "saved") {
        savedCount = pageTotalHits;
        newCount = 0;
      } else if (viewType === "new") {
        newCount = pageTotalHits;
        savedCount = Math.max(0, totalHits - newCount);
      } else {
        if (savedContactIds.length > 0) {
          try {
            const savedCountResult = await esClient.count({
              index: "contacts_search",
              query: {
                bool: {
                  ...baseEsQuery.bool,
                  filter: [
                    ...(baseEsQuery.bool.filter || []),
                    { ids: { values: savedContactIds } },
                  ],
                },
              },
            });
            savedCount = savedCountResult.count;
          } catch (countError) {
            console.error("Error counting saved items in searchController:", countError);
            // Fallback to any saved IDs we have locally (unfiltered if ES count fails)
            savedCount = savedContactIds.length;
          }
        } else {
          savedCount = 0;
        }
        newCount = Math.max(0, totalHits - savedCount);
      }

      const finalResponse = {
        results: contacts,
        counts: {
          total: totalHits,
          new: newCount,
          saved: savedCount,
          onPage: contacts.length,
        },
        page,
      };

      if (req.query?.debug === "1") {
        finalResponse.debug = {
          baseEsQuery,
          effectiveQuery,
          esIds: esIds.slice(0, 10),
          sampleHit: esHits[0]?._source || null,
        };
      }

      // ─── PAGINATION DEBUG ───────────────────────────────────────────────────
      //console.log(`🚀 [RESPONSE]   page=${page} | total=${finalResponse.counts.total} | new=${finalResponse.counts.new} | onPage=${finalResponse.counts.onPage}`);
      // ───────────────────────────────────────────────────────────────────────

      await redisClient.set(cacheKey, JSON.stringify(finalResponse), {
        EX: 30, // keep recent valid but allow quick propagation after manual DB clear
      });
      res.status(200).json(finalResponse);
    } catch (error) {
      console.error("❌ Search Error:", error);
      if (error.meta && error.meta.body && error.meta.body.error) {
        console.error(
          "🔥 [ES_CLIENT_ERROR] Detailed:",
          JSON.stringify(error.meta.body.error, null, 2),
        );
      }
      res.status(500).json({ error: "Search failed", message: error.message });
    }
  },

  getTotalContacts: async (req, res) => {
    try {
      const total = await contacts_v5.estimatedDocumentCount();
      res.status(200).json({ total });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  },

  getItemDetailsByIds: async (req, res) => {
    try {
      const { ids } = req.body;
      if (!ids || !Array.isArray(ids)) {
        return res.status(400).json({ error: "IDs array is required" });
      }

      const contacts = await contacts_v5.find({ _id: { $in: ids } });
      res.status(200).json(contacts);
    } catch (error) {
      console.error("Error fetching items by IDs:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  },

  findLeads: async (req, res) => {
    try {
      const { name, company, linkedin, email } = req.query;
      console.log("[findLeads] Incoming query:", { name, company, linkedin, email });

      if (!name && !company && !linkedin && !email) {
        return res
          .status(400)
          .json({ error: "At least one search criterion is required." });
      }

      const filters = {};

      if (name) {
        filters.personName = name;
      }

      if (company) {
        filters.organizationName = company;
      }

      if (linkedin) {
        const raw = String(linkedin).trim();
        const stripped = raw
          .replace(/^https?:\/\//i, "")
          .replace(/^www\./i, "")
          .replace(/\/?$/g, "");
        const parts = stripped.split("/").filter(Boolean);
        const username = parts.length > 0 ? parts[parts.length - 1] : stripped;

        const variants = Array.from(
          new Set([raw, stripped, username].filter(Boolean)),
        );

        filters.personLinkedinUrl = variants;
        filters.organizationLinkedinUrl = variants;
      }

      if (email) {
        filters.personEmail = String(email).trim().toLowerCase();
      }

      filters.limit = 20;
      req.body = { ...req.body, filters };

      // Manually trigger unified search since it abstracts the ES fetch logic
      const finalResponse = await executeSearch({
        userId: req.user ? req.user.userId : null,
        filters,
        excludedFilters: {},
        debugMode: req.query?.debug === "1",
        forceRefresh: false,
      });

      return res.status(200).json(finalResponse);
    } catch (error) {
      console.error("Error in findLeads:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  },

  getFilterCounts: async (req, res) => {
    try {
      const { filterType } = req.query;

      let query = {};
      if (filterType) {
        query.filterType = filterType;
      }

      const counts = await FilterMetadata.find(query)
        .sort({ count: -1 })
        .limit(100)
        .lean();

      const grouped = counts.reduce((acc, curr) => {
        if (!acc[curr.filterType]) acc[curr.filterType] = [];
        acc[curr.filterType].push({ value: curr.value, count: curr.count });
        return acc;
      }, {});

      res.status(200).json(grouped);
    } catch (error) {
      console.error("Error fetching filter counts:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  },

  exportContactsCsv: async (req, res) => {
    return await exportContactsToCsv(req.body, res);
  },

  // --- Share Search State ---
  saveShareState: async (req, res) => {
    try {
      // Multi-tenant: scope shared searches to workspace owner
      const userId = req.workspaceOwner;
      const { filters, excludedFilters } = req.body;

      const shareId =
        Math.random().toString(36).substring(2, 8) + Date.now().toString(36);

      const sharedSearch = new SharedSearch({
        shareId,
        userId,
        filters,
        excludedFilters,
      });

      await sharedSearch.save();

      const frontendUrl =
        process.env.FRONTEND_URL || `${req.protocol}://${req.get("host")}`;

      const page = filters?.currentPage || 1;
      const limit = filters?.limit || 25;

      res.json({
        shareId,
        url: `${frontendUrl}/search?s=${shareId}&page=${page}&limit=${limit}`,
      });
    } catch (error) {
      console.error("Error saving share state:", error);
      res.status(500).json({ error: "Failed to save share state" });
    }
  },

  getShareState: async (req, res) => {
    try {
      const { shareId } = req.params;

      const sharedSearch = await SharedSearch.findOne({ shareId });
      if (!sharedSearch) {
        return res.status(404).json({ error: "Share not found" });
      }

      res.json({
        filters: sharedSearch.filters,
        excludedFilters: sharedSearch.excludedFilters,
      });
    } catch (error) {
      console.error("Error retrieving share state:", error);
      res.status(500).json({ error: "Failed to retrieve share state" });
    }
  },
};

module.exports = searchController;
