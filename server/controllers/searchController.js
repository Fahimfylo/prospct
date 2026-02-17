const mongoose = require("mongoose");
const parseNumber = require("../utils/parseNumber");
const contacts_v5 = require("../models/Contacts");
const SavedItem = require("../models/SavedItem");
const List = require("../models/List");
const redisClient = require("../redisClient.js");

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
      const lastId = filters.lastId || null;
      const isFilterApplied = filters.countries?.length || 
                            filters.jobTitle?.length || 
                            (filters.personName && filters.personName.length > 2) || 
                            (filters.organizationName && filters.organizationName.length > 2);

      const isFirstPageLoad = !isFilterApplied && !lastId;

      // 1. REDIS CACHE CHECK (Keep as is)
      const cacheKey = generateCacheKey(userId, filters, excludedFilters);
      const cached = await redisClient.get(cacheKey).catch(() => null);
      if (cached) return res.status(200).json(JSON.parse(cached));

      // 2. BUILD MATCH STAGE
      
      const matchStage = {};
      // 1. CRITICAL: Convert lastId to ObjectId or comparison fails on 60M docs
      if (lastId && mongoose.Types.ObjectId.isValid(lastId)) {
        matchStage._id = { $gt: new mongoose.Types.ObjectId(lastId) };
      }
      
     /* // Keyset Pagination
      if (lastId) {
        matchStage._id = { $gt: lastId };
      }

      // 3. INDEX-DRIVEN FILTERS (Matches idx_prospecting_main)
      
      // Rule: Always put Country first if available (Highest Selectivity)
      if (filters.countries?.length) {
        matchStage["_source.person_location_country"] = { $in: filters.countries };
      }

      // Rule: Title is the second part of our index
      if (filters.jobTitle?.length) {
        matchStage["_source.person_title"] = { $in: filters.jobTitle };
      }*/
     const getValidArray = (arr) => Array.isArray(arr) ? arr.filter(i => i && i.trim() !== "") : [];
     const validCountries = getValidArray(filters.countries);
     const validTitles = getValidArray(filters.jobTitle);
     const validSeniority = getValidArray(filters.seniority);

     //if (validCountries.length > 0) matchStage["_source.person_location_country"] = { $in: validCountries };
     if (validSeniority.length > 0) {
     // Use the same regex approach as Title to catch 'manager', 'Manager', or 'MANAGER'
     const seniorityRegexes = validSeniority.map(level => {
       const escaped = level.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
       return new RegExp(`^${escaped}`, 'i'); // 'i' flag for case-insensitivity
     });

      // This hits the 'person_seniority' part of your compound indexes
      matchStage["_source.person_seniority"] = { $in: seniorityRegexes };
    }
     
     if (validTitles.length > 0) {
       const titleRegexes = validTitles.map(title => {
         const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
         return new RegExp(`^${escaped}`, 'i'); 
       });
       matchStage["_source.person_title"] = { $in: titleRegexes };
     }

     if (validSeniority.length > 0) matchStage["_source.person_seniority"] = { $in: validSeniority };
     
     if (lastId) matchStage._id = { $gt: new mongoose.Types.ObjectId(lastId) };

      // 4. NON-INDEXED FILTERS (These will "filter" the results found by the index)
      
      // Organization Name - OPTIMIZED for multiple values
      if (filters.organizationName) {
        const orgs = Array.isArray(filters.organizationName) 
          ? filters.organizationName 
          : [filters.organizationName];
          
        const validOrgs = orgs.filter(o => typeof o === 'string' && o.length > 1);
        
        if (validOrgs.length > 0) {
          const regexes = validOrgs.map(val => {
            const escaped = val.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return new RegExp(`^${escaped}`);
          });
          matchStage["_source.sanitized_organization_name_unanalyzed"] = { $in: regexes };
        }
      }

      // Person Name - OPTIMIZED for multiple values
      if (filters.personName) {
        const names = Array.isArray(filters.personName) 
          ? filters.personName 
          : [filters.personName];

        const validNames = names.filter(n => typeof n === 'string' && n.length > 1);

        if (validNames.length > 0) {
           const regexes = validNames.map(val => {
             const escaped = val.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
             return new RegExp(`^${escaped}`);
           });
           matchStage["_source.person_name_unanalyzed_downcase"] = { $in: regexes };
        }
      }

      // Additional Filters
      // Additional Filters
      if (filters.industry?.length) {
        const validIndustries = Array.isArray(filters.industry) 
          ? filters.industry.filter(i => i && i.trim() !== "") 
          : [];

        if (validIndustries.length > 0) {
          const industryRegexes = validIndustries.map(ind => {
            const escaped = ind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return new RegExp(`^${escaped}`, 'i');
          });
          matchStage["_source.organization_industries"] = { $in: industryRegexes };
        }
      }
      
      if (filters.seniority?.length) {
        matchStage["_source.person_seniority"] = { $in: filters.seniority };
      }

      if (filters.emailStatus?.length) {
        matchStage["_source.person_email_status_cd"] = { $in: filters.emailStatus };
      }

      // 5. AGGREGATION PIPELINE
      const pipeline = [
        { $match: matchStage },
        { $sort: { _id: 1 } }, // Uses the _id: 1 part of the index
        { $limit: limit },
        {
          $lookup: {
            from: "saveditems",
            let: { contactId: "$_id" },
            pipeline: [
              { $match: { $expr: { $and: [ 
                { $eq: ["$itemId", "$$contactId"] }, 
                { $eq: ["$userId", userId] } 
              ] } } },
              { $limit: 1 },
              { $project: { _id: 1 } }
            ],
            as: "saved_data"
          }
        },
        {
          $project: {
            _source: 1, 
            is_saved: { $gt: [{ $size: "$saved_data" }, 0] }
          }
        }
      ];

      // --- 6. EXECUTE QUERY WITH SMART HINTING (UPDATED) ---

    /* let indexHint = null;

      // Priority 1: Global Search (Requires Country + Title/Seniority)
      if (filters.countries?.length && (filters.jobTitle?.length || filters.seniority?.length)) {
        indexHint = "idx_global_search_v1";
      }
      // Priority 2: Country Anchor (Country is present, but maybe not title)
      else if (filters.countries?.length) {
        indexHint = "idx_anchor_country_v1";
      }
      // Priority 3: Role Anchor (No Country, but has Title)
      else if (filters.jobTitle?.length) {
        indexHint = "idx_anchor_role_v1";
      }
      // Default: Fallback to ID index for pure pagination
      else {
        indexHint = "_id_";
      }

      // Query Options
      const queryOptions = {
        maxTimeMS: 20000, // Reduced to 20s for better UX on 60M scale
        allowDiskUse: false,
        hint: indexHint // Force the calculated index
      };

      const contacts = await contacts_v5.aggregate(pipeline)
        .option(queryOptions);*/
      // --- 6. EXECUTE QUERY WITH SMART HINTING (REFINED) ---
     let indexHint = "_id_"; // Default fallback
     
     // Priority Logic based on your specific Indexes
     if (validCountries.length > 0) {
       if (validTitles.length > 0 || validSeniority.length > 0) {
         indexHint = "idx_global_search_v1";
       } else {
         // Uses { country, _id, title } - Perfect for country-only search + pagination
         indexHint = "idx_anchor_country_v1";
       }
     } else if (validTitles.length > 0) {
       // Uses { title, seniority, _id } - Perfect for title-only search
       indexHint = "idx_anchor_role_v1";
     }
     
     const queryOptions = {
       maxTimeMS: 25000, 
       allowDiskUse: false,
       hint: indexHint 
     };
     
     // Log the hint for debugging in your VPS console
     console.log(`🔎 Querying 60M docs using Index: ${indexHint}`);
     
     const contacts = await contacts_v5.aggregate(pipeline).option(queryOptions);


      // --- 7. RESPONSE & CACHE ---
      const lastDoc = contacts.length > 0 ? contacts[contacts.length - 1] : null;
      const finalResponse = {
        results: contacts,
        counts: { total: 61400000, onPage: contacts.length },
        lastId: lastDoc ? lastDoc._id : null
      };

      await redisClient.set(cacheKey, JSON.stringify(finalResponse), { EX: 300 });
      res.status(200).json(finalResponse);

    } catch (error) {
      console.error("❌ Search Error:", error);
      res.status(500).json({ error: "Query Timeout", message: "Please select a Country or Title to narrow results." });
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
};

module.exports = searchController;
