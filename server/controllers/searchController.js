const mongoose = require("mongoose");
const parseNumber = require("../utils/parseNumber");
const contacts_v5 = require("../models/Contacts");
// NOTE: saved contacts are now stored in SavedContacts model (savedcontacts collection)
const List = require("../models/List");
const SavedItem = require("../models/SavedItem");
const SavedContacts = require("../models/SavedContacts");
const redisClient = require("../redisClient.js");
const { Client } = require("@elastic/elasticsearch");
const fastCsv = require("fast-csv");

/** ES_HOST = "https://109.199.103.178:9200"
ES_USERNAME = "elastic"
ES_PASSWORD = "yvUyjmlS3EkEF9MMoh4L"
ES_INDEX = "contacts_search" */
const esClient = new Client({
  node: "https://109.199.103.178:9200",
  auth: {
    username: "elastic",
    password: "yvUyjmlS3EkEF9MMoh4L",
  },
  tls: {
    rejectUnauthorized: false, // MUST be false for self-signed VPS certs
  },
  // CRITICAL: Disable sniffing. It causes a 10s timeout on single-node VPS.
  sniffOnStart: false,
  sniffOnConnectionFault: false,
  maxRetries: 5,
  requestTimeout: 60000, // 60 seconds
});

// Removed old mongo buildRangeQueries since we use ElasticSearch ranges now
// Helper: Generate deterministic cache key
const generateCacheKey = (userId, filters, excludedFilters) => {
  const normalizeObj = (obj) => {
    if (!obj || typeof obj !== "object") return "";
    return Object.keys(obj)
      .sort()
      .map((k) => {
        const val = obj[k];
        if (Array.isArray(val)) return `${k}:${val.sort().join(",")}`;
        if (typeof val === "object") return `${k}:${JSON.stringify(val)}`;
        return `${k}:${val}`;
      })
      .join("|");
  };
  return `search:v2:${userId}:${normalizeObj(filters)}:${normalizeObj(excludedFilters)}`;
};

const searchController = {
  // --- Main search ---
  search: async (req, res) => {
    try {
      const { userId } = req.user;
      const { filters = {}, excludedFilters = {} } = req.body;

      const limit = Math.min(
        filters.viewType === "saved" ? 1000 : filters.limit || 25,
        1000,
      );
      const page = parseInt(filters.currentPage) || parseInt(filters.page) || 1;
      const debugMode = req.query?.debug === "1";

      // 🔍 DEBUG 1: What did the frontend actually send?
      ////console.log("🛠️ [DEBUG] Incoming filters:", JSON.stringify(filters, null, 2));

      // 1. REDIS CACHE CHECK (skip in debug mode or forced refresh)
      const cacheKey = generateCacheKey(userId, filters, excludedFilters);
      const forceRefresh = req.query?.refresh === "1" || req.query?.noCache === "1";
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
        countries: { type: "keyword", esField: "country", transform: toProperCase, useKeywordSuffix: false },
        emailStatus: { type: "keyword", esField: "email_status", transform: toProperCase, useKeywordSuffix: false },
        gender: { type: "keyword", esField: "person_gender", transform: toProperCase, useKeywordSuffix: false },
        city: { type: "wildcard", esField: "city", useKeywordSuffix: false }, // Partial match
        zip: { type: "wildcard", esField: "postal_code", useKeywordSuffix: false }, // Partial match
        seniority: { type: "keyword", esField: "seniority", transform: toLower, useKeywordSuffix: false },
        industry: { type: "keyword", esField: "industry", transform: toLower, useKeywordSuffix: true },
        jobTitle: { type: "match_phrase", esField: "title", arrayMode: "should" },
        organizationName: { type: "match_phrase_prefix", esField: "company_name" },
        organization_name: { type: "match_phrase_prefix", esField: "company_name" },
        personName: { type: "match_phrase_prefix", esField: "full_name" },
        person_name: { type: "match_phrase_prefix", esField: "full_name" },
        // Enrich-specific fields
        // Email and LinkedIn are stored as raw strings; wildcard matching works more reliably.
        personEmail: { type: "wildcard", esField: "email", useKeywordSuffix: false },
        person_email: { type: "wildcard", esField: "email", useKeywordSuffix: false },
        personLinkedinUrl: { type: "wildcard", esField: "linkedin_url", useKeywordSuffix: false },
        person_linkedin_url: { type: "wildcard", esField: "linkedin_url", useKeywordSuffix: false },
        organizationLinkedinUrl: { type: "wildcard", esField: "company_linkedin_url", useKeywordSuffix: false },
        organization_linkedin_url: { type: "wildcard", esField: "company_linkedin_url", useKeywordSuffix: false },
        revenueThousands: { type: "range", esField: "revenue" },
        revenueRange: {
          type: "range",
          esField: "revenue",
          rangeKeywordField: "revenue_range",
          divider: 1000,
        },
        employeeRange: {
          type: "range",
          esField: "employee_count",
          rangeKeywordField: "employee_range",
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
            const targetField = config.esField || key;
            const fieldName = config.useKeywordSuffix !== false ? `${targetField}.keyword` : targetField;
            filter.push({ terms: { [fieldName]: processed } });
            break;
          }
          case "match_phrase": {
            const targetField = config.esField || key;
            if (config.arrayMode === "should") {
              must.push({
                bool: {
                  should: validValues.map((v) => ({
                    match_phrase: { [targetField]: v },
                  })),
                  minimum_should_match: 1,
                },
              });
            }
            break;
          }
          case "match_phrase_prefix": {
            const targetField = config.esField || key;
            if (validValues[0].length > 2) {
              must.push({ match_phrase_prefix: { [targetField]: validValues[0] } });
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
                    const targetKeywordField = config.rangeKeywordField || `${key}.keyword`;
                    return { term: { [targetKeywordField]: "Unknown" } };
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
            const targetField = config.esField || key;
            const wildcardQueries = validValues.flatMap((v) => {
              const queryValue = `*${v}*`;
              const queries = [
                {
                  wildcard: {
                    [targetField]: {
                      value: queryValue,
                      case_insensitive: true,
                    },
                  },
                }
              ];
              // Keep backward compatibility for older mappings if needed, but our mapping tells us when to not suffix
              if (config.useKeywordSuffix !== false) {
                 queries.push({
                   wildcard: {
                     [`${targetField}.keyword`]: {
                       value: queryValue,
                       case_insensitive: true,
                     },
                   },
                 });
              }
              return queries;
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
        //console.log("[Filter Debug] Employee Range Filter Query:", JSON.stringify(baseEsQuery, null, 2));
      }

      // fetch all saved contact IDs for this user (if any)
      const viewType = (filters.viewType || "total").toLowerCase();
      const savedItemDocs = await SavedItem.find({ userId }).select("contactId").lean();
      const savedContactsDocs = await SavedContacts.find({ userId }).select("contactId").lean();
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

  // --- Other endpoints (kept as is) ---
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
        // Search for person names using the same logic as /api/search
        filters.personName = name;
      }

      if (company) {
        // Search for company name using the same logic as /api/search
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

        // Use the same fields / wildcard matching that /api/search uses.
        filters.personLinkedinUrl = variants;
        filters.organizationLinkedinUrl = variants;
      }

      if (email) {
        filters.personEmail = String(email).trim().toLowerCase();
      }

      // Enrich expects a single result, but /api/search works in pages.
      // Keep a reasonable limit so we can return multiple matches when available.
      filters.limit = 20;

      req.body = { ...req.body, filters };
      return await searchController.search(req, res);
    } catch (error) {
      console.error("Error in findLeads:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  },

  getFilterCounts: async (req, res) => {
    try {
      const { filterType } = req.query; // optional: ?filterType=jobTitle

      let query = {};
      if (filterType) {
        query.filterType = filterType;
      }

      const counts = await require("../models/FilterMetadata")
        .find(query)
        .sort({ count: -1 })
        .limit(100) // Return top 100 for each or total? Logic depends on UI usage.
        .lean();

      // Group by filterType for easier frontend consumption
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
    const requestId = `EXPORT-${Date.now()}`;
    const { ids, exportOption, selectedColumns } = req.body;
    const BATCH_SIZE = 2000;

    // ── Memory helper ────────────────────────────────────────────────────────
    const memMB = () => {
      const m = process.memoryUsage();
      return `heap:${Math.round(m.heapUsed / 1024 / 1024)}MB rss:${Math.round(m.rss / 1024 / 1024)}MB`;
    };

    //console.log(`\n🔵 [${requestId}] START exportContactsCsv`);
    //console.log(`   ids.length  : ${Array.isArray(ids) ? ids.length : 'N/A (filter-mode)'}`);
    //console.log(`   exportOption: ${exportOption}`);    //console.log(`   selectedColumns: ${selectedColumns ? selectedColumns.length : 'all'}`);    //console.log(`   memory START: ${memMB()}`);

    // ── Socket guard: abort ES loop immediately if client disconnects ─────────
    let clientGone = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientGone = true;
        console.warn(
          `⚡ [${requestId}] CLIENT DISCONNECTED — aborting export stream`,
        );
      } else {
        //console.log(`✅ [${requestId}] Stream delivered successfully.`);
      }
    });

    // ── Stream headers + CSV pipe ─────────────────────────────────────────────
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="prospct_export_${Date.now()}.csv"`,
    );
    res.setHeader("Transfer-Encoding", "chunked");

    const csvStream = fastCsv.format({ headers: true, writeBOM: true });
    csvStream.pipe(res);

    // ── Backpressure helper: waits for 'drain' if buffer is full ─────────────
    const writeRow = (row) =>
      new Promise((resolve) => {
        const ok = csvStream.write(row);
        if (ok) return resolve();
        csvStream.once("drain", resolve);
      });

    try {
      // 1. Build the Elasticsearch query
      let esQuery = { match_all: {} };

      if (ids && Array.isArray(ids) && ids.length > 0) {
        esQuery = { terms: { _id: ids } };
      }

      if (exportOption === "verified") {
        esQuery = {
          bool: {
            must: [
              esQuery,
              { term: { "email_status": "Verified" } },
            ],
          },
        };
      }

      // 2. First page (search_after pagination — fastest for bulk export)
      const tStart = Date.now();
      //console.log(`   [${requestId}] 🔍 ES search START | ${memMB()}`);

      let response = await esClient.search({
        index: "contacts_search",
        size: BATCH_SIZE,
        query: esQuery,
        sort: [{ _doc: "asc" }],
        _source: true,
      });

      let hits = response.hits.hits;
      let totalStreamed = 0;
      let batchNum = 0;

      //console.log(`   [${requestId}] 🔍 First page: ${hits.length} hits | ${Date.now() - tStart}ms`);

      // 3. Stream loop: fetch → map 27 fields → write → next batch
      while (hits && hits.length > 0) {
        if (clientGone) {
          console.warn(
            `   [${requestId}] Aborting at batch #${batchNum} — client disconnected`,
          );
          break;
        }

        batchNum++;
        const batchT = Date.now();
        //console.log(`   [${requestId}] 📦 Batch #${batchNum} | ${hits.length} rows | ${memMB()}`);

        // Use the Mongo contacts collection (same source as the UI) so that exported fields match the app display
        const batchIds = hits.map((hit) => hit._id);
        const docs = await contacts_v5.find({ _id: { $in: batchIds } }).lean();
        const docsById = new Map(docs.map((d) => [d._id, d]));
        const hitSourcesById = new Map(
          hits.map((h) => [h._id, h._source || {}]),
        );

        for (const id of batchIds) {
          if (clientGone) break;
          const doc = docsById.get(id);
          const mongoSource = doc ? (doc._source || doc) : {};
          const hitSource = hitSourcesById.get(id) || {};
          const src = {
            ...hitSource,
            ...mongoSource,
          };

          // Build the complete row data
          const fullRowData = {
            "Name": src.full_name || src.person_name || "N/A",
            "Company": src.company_name || src.organization_name || "N/A",
            "Email": src.email || src.person_email || "N/A",
            "Phone": src.sanitized_phone || src.person_phone || "N/A",
            "Location": [
              src.city || src.person_location_city,
              src.state || src.person_location_state,
              src.country || src.person_location_country
            ].filter(Boolean).join(", ") || "N/A",
            "Employees": src.employee_count !== undefined ? src.employee_count : (src.organization_num_current_employees || "N/A"),
            "Industry": Array.isArray(src.industries || src.organization_industries)
              ? (src.industries || src.organization_industries).join(", ")
              : src.industry ||
                src.organization_industries ||
                "N/A",
            "Keywords": src.keywords_str || src.organization_relevant_keywords_str || "N/A",
          };

          // Filter row data based on selected columns
          const rowData = selectedColumns && selectedColumns.length > 0
            ? Object.fromEntries(
                Object.entries(fullRowData).filter(([key]) => selectedColumns.includes(key))
              )
            : fullRowData;

          await writeRow(rowData);
        }

        totalStreamed += hits.length;
        //console.log(`   [${requestId}] Batch #${batchNum} done in ${Date.now() - batchT}ms | total: ${totalStreamed}`);

        if (clientGone) break;

        // Pull next page via search_after
        const lastHit = hits[hits.length - 1];
        const t2 = Date.now();

        response = await esClient.search({
          index: "contacts_search",
          size: BATCH_SIZE,
          query: esQuery,
          sort: [{ _doc: "asc" }],
          search_after: lastHit.sort,
          _source: true,
        });

        //console.log(`   [${requestId}] ⏱  search_after: ${Date.now() - t2}ms | next: ${response.hits.hits.length} | ${memMB()}`);
        hits = response.hits.hits;
      }

      //console.log(`✅ [${requestId}] DONE | rows: ${totalStreamed} | elapsed: ${Date.now() - tStart}ms | ${memMB()}`);
    } catch (error) {
      console.error(`\n🔴 [${requestId}] EXPORT ERROR`);
      console.error(`   message : ${error.message}`);
      console.error(`   code    : ${error.code}  syscall: ${error.syscall}`);
      console.error(`   stack   :\n`, error.stack);

      if (!res.headersSent) {
        res
          .status(500)
          .json({ error: "Export stream failed", message: error.message });
      }
    } finally {
      // Always end the CSV stream — success, error, or client abort
      csvStream.end();
    }
  },

  // --- Share Search State ---
  saveShareState: async (req, res) => {
    try {
      const { userId } = req.user;
      const { filters, excludedFilters } = req.body;
      const SharedSearch = require("../models/SharedSearch");

      // Generate a short, unique share ID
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
      const SharedSearch = require("../models/SharedSearch");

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
