const mongoose = require("mongoose");
const parseNumber = require("../utils/parseNumber");
const contacts_v5 = require("../models/Contacts");
const SavedItem = require("../models/SavedItem");
const List = require("../models/List");
const redisClient = require("../redisClient.js");
const { Client } = require('@elastic/elasticsearch');

const esClient = new Client({
  node: 'https://75.119.131.143:9200',
  auth: {
    username: 'elastic',
    password: 'kxz97GRgvI6a55f5QjmZ'
  },
  tls: {
    rejectUnauthorized: false // MUST be false for self-signed VPS certs
  },
  // CRITICAL: Disable sniffing. It causes a 10s timeout on single-node VPS.
  sniffOnStart: false,
  sniffOnConnectionFault: false,
  maxRetries: 5,
  requestTimeout: 60000 // 60 seconds
});

// Removed old mongo buildRangeQueries since we use ElasticSearch ranges now
// Helper: Generate deterministic cache key
const generateCacheKey = (userId, filters, excludedFilters) => {
  const normalizeObj = (obj) => {
    if (!obj || typeof obj !== 'object') return '';
    return Object.keys(obj)
      .sort()
      .map(k => {
        const val = obj[k];
        if (Array.isArray(val)) return `${k}:${val.sort().join(',')}`;
        if (typeof val === 'object') return `${k}:${JSON.stringify(val)}`;
        return `${k}:${val}`;
      })
      .join('|');
  };
  return `search:v2:${userId}:${normalizeObj(filters)}:${normalizeObj(excludedFilters)}`;
};

const searchController = {
  // --- Main search ---
  search: async (req, res) => {
    try {
      const { userId } = req.user;
      const { filters = {}, excludedFilters = {} } = req.body;

      const limit = Math.min(filters.limit || 25, 100);
      const page = parseInt(filters.currentPage) || parseInt(filters.page) || 1;

      // 🔍 DEBUG 1: What did the frontend actually send?
      console.log("🛠️ [DEBUG] Incoming filters:", JSON.stringify(filters, null, 2));

      // 1. REDIS CACHE CHECK
      const cacheKey = generateCacheKey(userId, filters, excludedFilters);
      const cached = await redisClient.get(cacheKey).catch(() => null);
      if (cached) {
        //console.log(`⚡ [CACHE HIT] page=${page} | key=${cacheKey.slice(0, 60)}...`);
        return res.status(200).json(JSON.parse(cached));
      }

      // 2. BUILD ELASTICSEARCH QUERY
      const must = [];
      const filter = [];

      const toProperCase = v => String(v).replace(/\b\w/g, c => c.toUpperCase());
      const toLower = v => String(v).toLowerCase();

      // DYNAMIC FILTER CONFIGURATION
      const fieldConfig = {
        countries: { type: 'keyword', transform: toProperCase },
        emailStatus: { type: 'keyword', transform: toProperCase },
        gender: { type: 'keyword', transform: toProperCase },
        city: { type: 'wildcard' }, // Partial match
        zip: { type: 'wildcard' }, // Partial match
        seniority: { type: 'keyword', transform: toLower },
        industry: { type: 'keyword', transform: toLower },
        jobTitle: { type: 'match_phrase', arrayMode: 'should' },
        organizationName: { type: 'match_phrase_prefix' },
        personName: { type: 'match_phrase_prefix' },
        revenueThousands: { type: 'range' },
        revenueRange: { type: 'range', esField: 'revenueThousands', divider: 1000 }
      };

      Object.entries(filters).forEach(([key, values]) => {
        const config = fieldConfig[key];
        if (!config || !values) return;

        const validValues = (Array.isArray(values) ? values : [values]).filter(
          v => v !== undefined && v !== null && String(v).trim() !== ""
        );
        if (validValues.length === 0) return;

        switch (config.type) {
          case 'keyword': {
            const processed = config.transform ? validValues.map(config.transform) : validValues;
            filter.push({ terms: { [`${key}.keyword`]: processed } });
            break;
          }
          case 'match_phrase': {
            if (config.arrayMode === 'should') {
              must.push({
                bool: {
                  should: validValues.map(v => ({ match_phrase: { [key]: v } })),
                  minimum_should_match: 1
                }
              });
            }
            break;
          }
          case 'match_phrase_prefix': {
            if (validValues[0].length > 2) {
              must.push({ match_phrase_prefix: { [key]: validValues[0] } });
            }
            break;
          }
          case 'range': {
            const esFieldName = config.esField || key;
            const divider = config.divider || 1;
            const rangeQueries = validValues.map(range => {
              if (typeof range === 'object') {
                const rParams = {};
                if (range.gte != null) rParams.gte = Number(range.gte) / divider;
                if (range.lte != null) rParams.lte = Number(range.lte) / divider;
                if (range.gt != null) rParams.gt = Number(range.gt) / divider;
                if (range.lt != null) rParams.lt = Number(range.lt) / divider;
                return { range: { [esFieldName]: rParams } };
              } else {
                const cleanStr = String(range).replace(/[\$,€£\s]/g, '').trim();

                if (cleanStr.toUpperCase() === 'UNKNOWN') {
                  // Direct keyword match since the data stores revenueRange string 'Unknown'
                  return { term: { [`${key}.keyword`]: 'Unknown' } };
                }

                const rParams = {};
                if (cleanStr.includes('-')) {
                  const [minStr, maxStr] = cleanStr.split('-');
                  if (minStr) rParams.gte = parseNumber(minStr) / divider;
                  if (maxStr) rParams.lte = parseNumber(maxStr) / divider;
                } else if (cleanStr.startsWith('>=')) {
                  rParams.gte = parseNumber(cleanStr.slice(2)) / divider;
                } else if (cleanStr.startsWith('<=')) {
                  rParams.lte = parseNumber(cleanStr.slice(2)) / divider;
                } else if (cleanStr.startsWith('>')) {
                  rParams.gt = parseNumber(cleanStr.slice(1)) / divider;
                } else if (cleanStr.startsWith('<')) {
                  rParams.lt = parseNumber(cleanStr.slice(1)) / divider;
                }

                // Filter out any NaN values that might have squeaked by
                Object.keys(rParams).forEach(k => {
                  if (Number.isNaN(rParams[k])) {
                    delete rParams[k];
                  }
                });

                if (Object.keys(rParams).length > 0) {
                  return { range: { [esFieldName]: rParams } };
                }
                return null;
              }
            }).filter(Boolean); // Remove null queries

            if (rangeQueries.length > 0) {
              filter.push({ bool: { should: rangeQueries, minimum_should_match: 1 } });
            }
            break;
          }
          case 'wildcard': {
            const wildcardQueries = validValues.map(v => ({
              wildcard: {
                [`${key}.keyword`]: {
                  value: `*${v}*`,
                  case_insensitive: true
                }
              }
            }));
            filter.push({ bool: { should: wildcardQueries, minimum_should_match: 1 } });
            break;
          }
        }
      });

      // 🔍 DEBUG 2: What ES query are we actually sending?
      const esQuery = {
        bool: {
          must: must.length > 0 ? must : [{ match_all: {} }],
          filter
        }
      };

      // 🔍 DEBUG 2: Outgoing ES Query Body
      console.log("🛠️ [DEBUG] Constructed ES Query:", JSON.stringify({ query: esQuery }, null, 2));

      // ─── PAGINATION DEBUG ───────────────────────────────────────────────────
      //console.log(`📄 [PAGINATION] currentPage=${filters.currentPage} → page=${page} | limit=${limit} | from=${(page - 1) * limit}`);
      //console.log(`🔍 [FILTERS]    viewType=${filters.viewType} | filterClauses=${filter.length} | mustClauses=${must.length}`);
      // ───────────────────────────────────────────────────────────────────────

      // 3. EXECUTE ELASTICSEARCH SEARCH
      const esResponse = await esClient.search({
        index: 'contacts_search',
        from: (page - 1) * limit,
        size: limit,
        track_total_hits: true,   // ← bypass 10,000 cap, return exact count
        query: esQuery,
        _source: false
      });

      const totalHits = esResponse.hits.total.value;
      const esHits = esResponse.hits.hits;

      // 🔍 DEBUG 3: Intercept Incoming ES Response
      console.log(`🛠️ [DEBUG] ES Hits Found: ${totalHits}`);

      // ─── PAGINATION DEBUG ───────────────────────────────────────────────────
      console.log(`✅ [ES RESULT]  totalHits=${totalHits} | hitsOnPage=${esHits.length} | page=${page}`);
      // ───────────────────────────────────────────────────────────────────────

      if (esHits.length === 0) {
        console.log("⚠️  [ES] 0 hits — filters may be too narrow or field mapping mismatch.");
        return res.status(200).json({ results: [], counts: { total: 0, new: 0, saved: 0, onPage: 0 }, page });
      }

      const esIds = esHits.map(hit => hit._id);

      // 🔍 DEBUG 4: IDs we're fetching from MongoDB
      //console.log("🔍 [4] Fetching from MongoDB with IDs (first 3):", esIds.slice(0, 3));

      // 4. HYBRID FETCH: Full profile + saved status from MongoDB
      const contacts = await contacts_v5.aggregate([
        { $match: { _id: { $in: esIds } } },
        {
          $lookup: {
            from: "saveditems",
            let: { contactId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$itemId", "$$contactId"] },
                      { $eq: ["$userId", userId] }
                    ]
                  }
                }
              },
              { $limit: 1 }
            ],
            as: "saved_data"
          }
        },
        {
          $project: {
            _source: 1,
            is_saved: { $gt: [{ $size: "$saved_data" }, 0] }
          }
        },
        { $addFields: { __order: { $indexOfArray: [esIds, "$_id"] } } },
        { $sort: { __order: 1 } }
      ]);

      // ─── PAGINATION DEBUG ───────────────────────────────────────────────────
      console.log(`📦 [MONGO]      returned ${contacts.length} docs for page ${page}`);
      // ───────────────────────────────────────────────────────────────────────

      const finalResponse = {
        results: contacts,
        counts: {
          total: totalHits,  // all ES matching records  → used by viewType 'total'
          new: totalHits,  // net-new pool = ES hits   → used by viewType 'new'
          saved: 0,          // saved count not tracked in ES → Pagination compat
          onPage: contacts.length
        },
        page
      };

      // ─── PAGINATION DEBUG ───────────────────────────────────────────────────
      console.log(`🚀 [RESPONSE]   page=${page} | total=${finalResponse.counts.total} | new=${finalResponse.counts.new} | onPage=${finalResponse.counts.onPage}`);
      // ───────────────────────────────────────────────────────────────────────

      await redisClient.set(cacheKey, JSON.stringify(finalResponse), { EX: 300 });
      res.status(200).json(finalResponse);

    } catch (error) {
      console.error("❌ Search Error:", error);
      if (error.meta && error.meta.body && error.meta.body.error) {
        console.error("🔥 [ES_CLIENT_ERROR] Detailed:", JSON.stringify(error.meta.body.error, null, 2));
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
      // Placeholder implementation
      console.log("findLeads called with query:", req.query);
      res.status(200).json({ message: "Find leads endpoint (placeholder)", results: [] });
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

      const counts = await require("../models/FilterMetadata").find(query)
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
};

module.exports = searchController;
