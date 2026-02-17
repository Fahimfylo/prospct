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
  /*search: async (req, res) => {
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

// 1. Pagination (Strict ObjectId casting)
if (lastId && mongoose.Types.ObjectId.isValid(lastId)) {
  matchStage._id = { $gt: new mongoose.Types.ObjectId(lastId) };
}

const getValidArray = (arr) => Array.isArray(arr) ? arr.filter(i => i && i.trim() !== "") : [];
const validCountries = getValidArray(filters.countries);
const validTitles = getValidArray(filters.jobTitle);
const validSeniority = getValidArray(filters.seniority);
const validIndustries = getValidArray(filters.industry); // ✅ Added Industry

// 2. Country (Equality)
if (validCountries.length > 0) {
  matchStage["_source.person_location_country"] = { $in: validCountries };
}

// 3. JOB TITLE VARIATION LOGIC
if (validTitles.length > 0) {
  const variations = new Set();
  validTitles.forEach(t => {
    variations.add(t);                    // "IT Support Specialist"
    variations.add(t.toUpperCase());      // "IT SUPPORT SPECIALIST"
    variations.add(t.toLowerCase());      // "it support specialist"
    // Catch Title Case (e.g., if user types "it support")
    variations.add(t.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' '));
  });
  matchStage["_source.person_title"] = { $in: [...variations] };
}

// 4. SENIORITY VARIATION LOGIC
if (validSeniority.length > 0) {
  const variations = new Set();
  validSeniority.forEach(s => {
    variations.add(s);                    // "manager"
    variations.add(s.toLowerCase());      // "manager"
    variations.add(s.toUpperCase());      // "MANAGER"
    variations.add(s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()); // "Manager"
  });
  matchStage["_source.person_seniority"] = { $in: [...variations] };
}

// 5. INDUSTRY VARIATION LOGIC (Fixes your previous "Accounting" null issue)
if (validIndustries.length > 0) {
  const variations = new Set();
  validIndustries.forEach(i => {
    variations.add(i);
    variations.add(i.toLowerCase());
    variations.add(i.toUpperCase());
    variations.add(i.charAt(0).toUpperCase() + i.slice(1).toLowerCase());
  });
  matchStage["_source.organization_industries"] = { $in: [...variations] };
}

// 6. Organization & Person Name (Using Indexed Downcase fields)
if (filters.organizationName && filters.organizationName.length > 2) {
  const orgName = String(filters.organizationName).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  matchStage["_source.sanitized_organization_name_unanalyzed"] = new RegExp(`^${orgName}`);
}

if (filters.personName && filters.personName.length > 2) {
  const pName = String(filters.personName).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  matchStage["_source.person_name_unanalyzed_downcase"] = new RegExp(`^${pName}`);
}

// 7. Additional Filters (Email Status)
if (filters.emailStatus?.length) {
  matchStage["_source.person_email_status_cd"] = { $in: filters.emailStatus };
}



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
     /* if (filters.industry?.length) {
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
     // --- 4. INDUSTRY FILTER (REFINED FOR 60M) ---
    if (filters.industry?.length > 0) {
      const validIndustries = getValidArray(filters.industry);
      
      if (validIndustries.length > 0) {
        const industryVariations = [];
        validIndustries.forEach(ind => {
          industryVariations.push(ind); // "Accounting"
          industryVariations.push(ind.toLowerCase()); // "accounting"
          industryVariations.push(ind.toUpperCase()); // "ACCOUNTING"
          
          // Handle Title Case if input is lowercase
          const titleCase = ind.charAt(0).toUpperCase() + ind.slice(1).toLowerCase();
          if (!industryVariations.includes(titleCase)) industryVariations.push(titleCase);
             });
     
         // We use $in with exact strings. This allows MongoDB to hit the index 
         // for 'organization_industries' much faster than a regex.
         matchStage["_source.organization_industries"] = { $in: [...new Set(industryVariations)] };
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

     // --- 6. EXECUTE QUERY WITH SMART HINTING (UPDATED FOR SENIORITY INDEX) ---
     let indexHint = "_id_"; // Default fallback
     
     const hasCountry = validCountries.length > 0;
     const hasTitle = validTitles.length > 0;
     const hasSeniority = validSeniority.length > 0;
     
     // 1. Priority: Global (All 3 or Country + Title/Seniority)
     if (hasCountry && (hasTitle || hasSeniority)) {
       indexHint = "idx_global_search_v1";
     } 
     // 2. Priority: Country Only
     else if (hasCountry) {
       indexHint = "idx_anchor_country_v1";
     } 
     // 3. Priority: Title Only
     else if (hasTitle) {
       indexHint = "idx_anchor_role_v1";
     }
     // 4. NEW Priority: Seniority Only (Uses your new idx_anchor_seniority_v1)
     else if (hasSeniority) {
       indexHint = "idx_anchor_seniority_v1"; 
     }
     // 5. Fallback: Pagination only
     else {
       indexHint = "_id_";
     }
     
     const queryOptions = {
       maxTimeMS: 45000, 
       allowDiskUse: true,
       hint: indexHint 
     };
     
     console.log(`🚀 Routing 60M query to Index: ${indexHint}`);
     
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
  },*/
    // --- Main search ---
  search: async (req, res) => {
    try {
      const { userId } = req.user;
      const { filters = {}, excludedFilters = {} } = req.body;
      
      const limit = Math.min(filters.limit || 25, 50); 
      const lastId = filters.lastId || null;
      
      const getValidArray = (arr) => Array.isArray(arr) ? arr.filter(i => i && i.trim() !== "") : [];
      const validCountries = getValidArray(filters.countries);
      const validTitles = getValidArray(filters.jobTitle);
      const validSeniority = getValidArray(filters.seniority);
      const validIndustries = getValidArray(filters.industry);

      // 1. REDIS CACHE CHECK
      const cacheKey = generateCacheKey(userId, filters, excludedFilters);
      const cached = await redisClient.get(cacheKey).catch(() => null);
      if (cached) return res.status(200).json(JSON.parse(cached));

      // 2. BUILD MATCH STAGE
      const matchStage = {};

      // Keyset Pagination
      if (lastId && mongoose.Types.ObjectId.isValid(lastId)) {
        matchStage._id = { $gt: new mongoose.Types.ObjectId(lastId) };
      }

      // Index-Driven Filters (Variation Logic to avoid slow Regex /i)
      if (validCountries.length > 0) {
        matchStage["_source.person_location_country"] = { $in: validCountries };
      }

      if (validTitles.length > 0) {
        const variations = new Set();
        validTitles.forEach(t => {
          variations.add(t);
          variations.add(t.toUpperCase());
          variations.add(t.toLowerCase());
          variations.add(t.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' '));
        });
        matchStage["_source.person_title"] = { $in: [...variations] };
      }

      if (validSeniority.length > 0) {
        const variations = new Set();
        validSeniority.forEach(s => {
          variations.add(s);
          variations.add(s.toLowerCase());
          variations.add(s.toUpperCase());
          variations.add(s.charAt(0).toUpperCase() + s.slice(1).toLowerCase());
        });
        matchStage["_source.person_seniority"] = { $in: [...variations] };
      }

      if (validIndustries.length > 0) {
        const variations = new Set();
        validIndustries.forEach(i => {
          variations.add(i);
          variations.add(i.toLowerCase());
          variations.add(i.toUpperCase());
          variations.add(i.charAt(0).toUpperCase() + i.slice(1).toLowerCase());
        });
        matchStage["_source.organization_industries"] = { $in: [...variations] };
      }

      // Name & Org Search (Prefix Search is faster than partial)
      if (filters.organizationName && filters.organizationName.length > 2) {
        const orgName = String(filters.organizationName).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        matchStage["_source.sanitized_organization_name_unanalyzed"] = new RegExp(`^${orgName}`);
      }

      if (filters.personName && filters.personName.length > 2) {
        const pName = String(filters.personName).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        matchStage["_source.person_name_unanalyzed_downcase"] = new RegExp(`^${pName}`);
      }

      if (filters.emailStatus?.length) {
        matchStage["_source.person_email_status_cd"] = { $in: filters.emailStatus };
      }

      // 3. PIPELINE
      const pipeline = [
        { $match: matchStage },
        { $sort: { _id: 1 } },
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

      // 4. SMART HINTING LOGIC
      let indexHint = "_id_";
      const hasCountry = validCountries.length > 0;
      const hasTitle = validTitles.length > 0;
      const hasSeniority = validSeniority.length > 0;

      if (hasCountry && (hasTitle || hasSeniority)) indexHint = "idx_global_search_v1";
      else if (hasCountry) indexHint = "idx_anchor_country_v1";
      else if (hasTitle) indexHint = "idx_anchor_role_v1";
      else if (hasSeniority) indexHint = "idx_anchor_seniority_v1"; // Uses your new index

      // 5. EXECUTION WITH TIMEOUT HANDLER
      const queryOptions = {
        maxTimeMS: 45000, 
        allowDiskUse: true,
        hint: indexHint 
      };

      console.log(`🔎 Querying 60M docs using Index: ${indexHint}`);
      const contacts = await contacts_v5.aggregate(pipeline).option(queryOptions);

      const lastDoc = contacts.length > 0 ? contacts[contacts.length - 1] : null;
      const finalResponse = {
        results: contacts,
        counts: { total: 61400000, onPage: contacts.length },
        lastId: lastDoc ? lastDoc._id : null
      };

      await redisClient.set(cacheKey, JSON.stringify(finalResponse), { EX: 300 });
      res.status(200).json(finalResponse);

    } catch (error) {
      if (error.code === 50 || error.name === "MaxTimeMSExpired") {
        return res.status(408).json({ 
          error: "Timeout", 
          message: "Search is too broad. Please add a Country or Title." 
        });
      }
      console.error("❌ Search Error:", error);
      res.status(500).json({ error: "Server Error" });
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
