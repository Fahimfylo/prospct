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

// Helper: Build range queries for numeric fields
const buildRangeQueries = (ranges) =>
  (ranges || []).map((range) => {
    const [minStr, maxStr] = range
      .replace(/and/g, "-")
      .split("-")
      .map((s) => s.trim());
    const rangeQuery = {};
    if (minStr) rangeQuery.$gte = parseNumber(minStr);
    if (maxStr) rangeQuery.$lte = parseNumber(maxStr);
    return rangeQuery;
  });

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

      const limit = Math.min(filters.limit || 25, 50);
      const page = parseInt(filters.currentPage) || parseInt(filters.page) || 1;

      // 🔍 DEBUG 1: What did the frontend actually send?
      //console.log("🔍 [1] RAW FILTERS RECEIVED:", JSON.stringify(filters, null, 2));

      // 1. REDIS CACHE CHECK
      const cacheKey = generateCacheKey(userId, filters, excludedFilters);
      const cached = await redisClient.get(cacheKey).catch(() => null);
      if (cached) {
        //console.log("⚡ [CACHE HIT] Returning cached result for key:", cacheKey);
        return res.status(200).json(JSON.parse(cached));
      }

      // 2. BUILD ELASTICSEARCH QUERY
      const must = [];
      const filter = [];

      const toArray = (val) => {
        if (!val) return [];
        const arr = Array.isArray(val) ? val : [val];
        return arr.filter(v => v && String(v).trim() !== "");
      };

      const addTermsFilter = (esField, values) => {
        const valid = toArray(values);
        if (valid.length > 0) {
          filter.push({ terms: { [esField]: valid } });
        }
      };

      // ✅ Use terms on .keyword — exact match, fastest for enum values
      // Per-field case normalization to match actual stored casing in ES:
      //   countries, emailStatus, gender → Title Case ("Sweden", "Verified", "Unknown")
      //   industry, seniority           → lowercase  ("telecommunications", "c_suite")
      const addKeywordFilter = (esField, values, normalize = v => v) => {
        const valid = toArray(values).map(normalize);
        if (valid.length > 0) {
          filter.push({ terms: { [`${esField}.keyword`]: valid } });
        }
      };

      const toProperCase = v => v.replace(/\b\w/g, c => c.toUpperCase());
      const toLower      = v => v.toLowerCase();

      addKeywordFilter("countries",   filters.countries,   toProperCase);
      addKeywordFilter("emailStatus", filters.emailStatus, toProperCase);
      addKeywordFilter("gender",      filters.gender,      toProperCase);
      addKeywordFilter("seniority",   filters.seniority,   toLower);
      addKeywordFilter("industry",    filters.industry,    toLower);

      // jobTitle: match_phrase on text field for partial/case-insensitive matching
      const validTitles = toArray(filters.jobTitle);
      if (validTitles.length > 0) {
        must.push({
          bool: {
            should: validTitles.map(t => ({ match_phrase: { "jobTitle": t } })),
            minimum_should_match: 1
          }
        });
      }

      if (filters.organizationName && filters.organizationName.length > 2) {
        must.push({ match_phrase_prefix: { "organizationName": filters.organizationName } });
      }

      const validPersonNames = toArray(filters.personName);
      if (validPersonNames.length > 0 && validPersonNames[0].length > 2) {
        must.push({ match_phrase_prefix: { "personName": validPersonNames[0] } });
      }

      // 🔍 DEBUG 2: What ES query are we actually sending?
      const esQuery = {
        bool: {
          must: must.length > 0 ? must : [{ match_all: {} }],
          filter
        }
      };
      //console.log("🔍 [2] ES QUERY BUILT:");
      //console.log("   must clauses:", must.length, JSON.stringify(must, null, 2));
      //console.log("   filter clauses:", filter.length, JSON.stringify(filter, null, 2));

      // 3. EXECUTE ELASTICSEARCH SEARCH
      const esResponse = await esClient.search({
        index: 'contacts_search',
        from: (page - 1) * limit,
        size: limit,
        track_total_hits: true,   // ← bypass 10,000 cap, return exact count
        query: esQuery,
        _source: false
      });

      // 🔍 DEBUG 3: What did ES return?
      //console.log("🔍 [3] ES RESPONSE:");
      //console.log("   Total hits:", esResponse.hits.total.value);
      //console.log("   Hits on this page:", esResponse.hits.hits.length);
      if (esResponse.hits.hits.length > 0) {
        //console.log("   Sample IDs:", esResponse.hits.hits.slice(0, 3).map(h => h._id));
      }

      const esHits = esResponse.hits.hits;

      if (esHits.length === 0) {
        console.log("⚠️  [3] ES returned 0 hits — check field names & index mapping!");
        return res.status(200).json({ results: [], counts: { total: 0, onPage: 0 }, page });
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

      // 🔍 DEBUG 5: What did MongoDB return?
      //console.log("🔍 [5] MongoDB returned:", contacts.length, "docs");
      if (contacts.length === 0 && esIds.length > 0) {
        //console.log("⚠️  [5] ES found IDs but MongoDB returned 0 docs!");
        //console.log("   This means the IDs from ES don't exist in contacts_v5 collection.");
        //console.log("   Sample ES IDs:", esIds.slice(0, 3));
      }

      const finalResponse = {
        results: contacts,
        counts: {
          total: esResponse.hits.total.value,
          onPage: contacts.length
        },
        page
      };

      // 🔍 DEBUG 6: Final response summary
      //console.log("✅ [6] FINAL RESPONSE: total =", finalResponse.counts.total, "| onPage =", finalResponse.counts.onPage);

      await redisClient.set(cacheKey, JSON.stringify(finalResponse), { EX: 300 });
      res.status(200).json(finalResponse);

    } catch (error) {
      console.error("❌ Search Error:", error);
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
