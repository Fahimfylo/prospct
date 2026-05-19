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

// Helper: Get exact unique companies count using composite aggregation
// This is slower but 100% accurate for domain-based deduplication
async function getExactUniqueCompaniesCount(esClient, baseQuery) {
  const uniqueDomains = new Set();
  const uniqueIds = new Set();
  const uniqueNames = new Set();
  let afterKey = null;
  let hasMore = true;
  let iterations = 0;
  const MAX_ITERATIONS = 100; // Safety limit

  // Priority 1: Get all unique domains
  while (hasMore && iterations < MAX_ITERATIONS) {
    iterations++;
    const response = await esClient.search({
      index: "contacts_search",
      size: 0,
      body: {
        query: {
          bool: {
            must: [
              baseQuery,
              { exists: { field: "organization_domain" } }
            ]
          }
        },
        aggs: {
          companies: {
            composite: {
              size: 10000,
              sources: [
                { domain: { terms: { field: "organization_domain.keyword", missing_bucket: true } } }
              ],
              ...(afterKey ? { after: afterKey } : {})
            }
          }
        }
      }
    });

    const buckets = response.aggregations?.companies?.buckets || [];
    buckets.forEach(bucket => {
      const domain = bucket.key?.domain;
      if (domain && domain !== "[missing]" && domain.length > 0) {
        uniqueDomains.add(domain.toLowerCase());
      }
    });

    afterKey = response.aggregations?.companies?.after_key;
    hasMore = !!afterKey && buckets.length === 10000;
  }

  // Priority 2: Get unique IDs for records without domain
  afterKey = null;
  hasMore = true;
  iterations = 0;

  while (hasMore && iterations < MAX_ITERATIONS) {
    iterations++;
    const response = await esClient.search({
      index: "contacts_search",
      size: 0,
      body: {
        query: {
          bool: {
            must: [
              baseQuery,
              { exists: { field: "organization_id" } },
              { bool: { must_not: { exists: { field: "organization_domain" } } } }
            ]
          }
        },
        aggs: {
          companies: {
            composite: {
              size: 10000,
              sources: [
                { id: { terms: { field: "organization_id.keyword", missing_bucket: true } } }
              ],
              ...(afterKey ? { after: afterKey } : {})
            }
          }
        }
      }
    });

    const buckets = response.aggregations?.companies?.buckets || [];
    buckets.forEach(bucket => {
      const id = bucket.key?.id;
      if (id && id.length > 0) {
        uniqueIds.add(id);
      }
    });

    afterKey = response.aggregations?.companies?.after_key;
    hasMore = !!afterKey && buckets.length === 10000;
  }

  // Priority 3: Get unique names for records without domain or ID
  afterKey = null;
  hasMore = true;
  iterations = 0;

  while (hasMore && iterations < MAX_ITERATIONS) {
    iterations++;
    const response = await esClient.search({
      index: "contacts_search",
      size: 0,
      body: {
        query: {
          bool: {
            must: [
              baseQuery,
              { exists: { field: "organization_name" } },
              { bool: { must_not: [{ exists: { field: "organization_domain" } }, { exists: { field: "organization_id" } }] } }
            ]
          }
        },
        aggs: {
          companies: {
            composite: {
              size: 10000,
              sources: [
                { name: { terms: { field: "organization_name", missing_bucket: true } } }
              ],
              ...(afterKey ? { after: afterKey } : {})
            }
          }
        }
      }
    });

    const buckets = response.aggregations?.companies?.buckets || [];
    buckets.forEach(bucket => {
      const name = bucket.key?.name;
      if (name && name !== "[missing]" && name.toLowerCase() !== "[missing]" && name.length > 0) {
        uniqueNames.add(name.toLowerCase().trim());
      }
    });

    afterKey = response.aggregations?.companies?.after_key;
    hasMore = !!afterKey && buckets.length === 10000;
  }

  console.log("[Exact Count] Results:", {
    uniqueDomains: uniqueDomains.size,
    uniqueIds: uniqueIds.size,
    uniqueNames: uniqueNames.size,
    total: uniqueDomains.size + uniqueIds.size + uniqueNames.size
  });

  return uniqueDomains.size + uniqueIds.size + uniqueNames.size;
}

const searchController = {

  // --- Main search ---

  search: async (req, res) => {

    try {

      const userId = req.workspaceOwner;

      const { filters = {}, excludedFilters = {} } = req.body;

      const debugMode = req.query?.debug === "1";

      const forceRefresh = req.query?.refresh === "1" || req.query?.noCache === "1";



      const finalResponse = await executeSearch({

        userId,

        filters,

        excludedFilters,

        debugMode,

        forceRefresh,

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

      const { filters, excludedFilters, visibleColumns } = req.body;



      const shareId =

        Math.random().toString(36).substring(2, 8) + Date.now().toString(36);



      const sharedSearch = new SharedSearch({

        shareId,

        userId,

        filters,

        excludedFilters,

        visibleColumns,

      });



      await sharedSearch.save();



      // Use CLIENT_URL or FRONTEND_URL from environment, fallback to request host

      const frontendUrl = process.env.CLIENT_URL || process.env.FRONTEND_URL;

      

      if (!frontendUrl && process.env.NODE_ENV === "production") {

        console.error("⚠️ WARNING: CLIENT_URL/FRONTEND_URL not set in production! Share links will use server host.");

      }



      const finalUrl = frontendUrl || `${req.protocol}://${req.get("host")}`;



      const page = filters?.currentPage || 1;

      const limit = filters?.limit || 25;



      res.json({

        shareId,

        url: `${finalUrl}/search?s=${shareId}&page=${page}&limit=${limit}`,

      });

    } catch (error) {

      console.error("Error saving share state:", error);

      res.status(500).json({ error: "Failed to save share state" });

    }

  },



  getCitySuggestions: async (req, res) => {

    try {

      const { query } = req.query;

      if (!query || query.length < 1) {

        return res.status(200).json({ suggestions: [] });

      }



      const startTime = Date.now();

      const isZipLike = /^\d/.test(query.trim());

      const esQuery = {

        index: "contacts_search",

        body: {

          size: 0,

          query: {

            bool: {

              should: [

                {

                  wildcard: {

                    "company_city": {

                      value: `${query}*`,

                      case_insensitive: true

                    }

                  }

                },

                {

                  wildcard: {

                    "company_state": {

                      value: `${query}*`,

                      case_insensitive: true

                    }

                  }

                },

                {

                  wildcard: {

                    "company_country": {

                      value: `${query}*`,

                      case_insensitive: true

                    }

                  }

                },

                {

                  wildcard: {

                    "company_postal_code": {

                      value: `${isZipLike ? "*" : ""}${query}*`

                    }

                  }

                },

                {

                  wildcard: {

                    "postal_code": {

                      value: `${isZipLike ? "*" : ""}${query}*`

                    }

                  }

                }

              ],

              minimum_should_match: 1

            }

          },

          aggs: {

            cities: {

              terms: {

                field: "company_city",

                size: 10,

                min_doc_count: 1

              }

            },

            states: {

              terms: {

                field: "company_state",

                size: 10,

                min_doc_count: 1

              }

            },

            countries: {

              terms: {

                field: "company_country",

                size: 10,

                min_doc_count: 1

              }

            },

            postal_codes: {

              terms: {

                field: "company_postal_code",

                size: 10,

                min_doc_count: 1

              }

            }

          }

        }

      };



      const response = await esClient.search(esQuery);

      const cityBuckets = response.aggregations?.cities?.buckets?.map(bucket => bucket.key) || [];

      const stateBuckets = response.aggregations?.states?.buckets?.map(bucket => bucket.key) || [];

      const countryBuckets = response.aggregations?.countries?.buckets?.map(bucket => bucket.key) || [];

      const postalBuckets = response.aggregations?.postal_codes?.buckets?.map(bucket => bucket.key) || [];

      const suggestions = [...new Set([...cityBuckets, ...stateBuckets, ...countryBuckets, ...postalBuckets])];



      const duration = Date.now() - startTime;

      console.log(`[City Suggestions] Query: "${query}" | Duration: ${duration}ms | Results: ${suggestions.length}`);



      res.status(200).json({ suggestions });

    } catch (error) {

      console.error("Error fetching city suggestions:", error);

      res.status(500).json({ error: "Failed to fetch city suggestions" });

    }

  },



  getCompanyDomainSuggestions: async (req, res) => {

    try {

      let { query } = req.query;

      if (!query || query.length < 2) {

        return res.status(200).json({ suggestions: [] });

      }

      // Extract domain from full URL if needed
      const trimmed = query.trim();
      let cleanQuery = trimmed;
      if (trimmed.includes(".") || trimmed.startsWith("http")) {
        try {
          let urlStr = trimmed;
          if (!urlStr.startsWith("http://") && !urlStr.startsWith("https://")) {
            urlStr = "https://" + urlStr;
          }
          const url = new URL(urlStr);
          cleanQuery = url.hostname.replace(/^www\./, "").toLowerCase();
        } catch {
          const match = trimmed.match(/(?:https?:\/\/)?(?:www\.)?([^/?]+)/i);
          if (match) cleanQuery = match[1].replace(/^www\./, "").toLowerCase();
        }
      }

      const startTime = Date.now();

      const isDomainQuery = cleanQuery.includes(".");

      let esQuery;

      if (isDomainQuery) {

        esQuery = {

          index: "contacts_search",

          body: {

            size: 0,

            query: {

              bool: {

                should: [

                  { wildcard: { "company_domain.keyword": { value: `*${cleanQuery}*` } } },

                  { wildcard: { "company_website": { value: `*${cleanQuery}*` } } }

                ],

                minimum_should_match: 1

              }

            },

            aggs: {

              companies: {

                terms: {

                  field: "company_name.keyword",

                  size: 10,

                  min_doc_count: 1

                },

                aggs: {

                  sample_domain: {

                    top_hits: {

                      size: 1,

                      _source: ["company_domain", "company_name"]

                    }

                  }

                }

              }

            }

          }

        };

      } else {

        esQuery = {

          index: "contacts_search",

          body: {

            size: 0,

            query: {

              wildcard: {

                "company_name.keyword": {

                  value: `${cleanQuery}*`

                }

              }

            },

            aggs: {

              companies: {

                terms: {

                  field: "company_name.keyword",

                  size: 5,

                  min_doc_count: 1

                },

                aggs: {

                  sample_domain: {

                    top_hits: {

                      size: 1,

                      _source: ["company_domain", "company_name"]

                    }

                  }

                }

              }

            }

          }

        };

      }

      const response = await esClient.search(esQuery);

      const companyBuckets = response.aggregations?.companies?.buckets || [];

      // Format suggestions with company name and domain from top_hits
      const suggestions = companyBuckets.map(bucket => {
        const hit = bucket.sample_domain?.hits?.hits?.[0]?._source;
        return {
          name: hit?.company_name || bucket.key,
          domain: hit?.company_domain || '',
          employeeCount: bucket.doc_count
        };
      }).filter(s => s.name);

      const duration = Date.now() - startTime;

      console.log(`[Company Domain Suggestions] Query: "${cleanQuery}" | Duration: ${duration}ms | Results: ${suggestions.length}`);

      res.status(200).json({ suggestions });

    } catch (error) {

      console.error("Error fetching company domain suggestions:", error);

      res.status(500).json({ error: "Failed to fetch company domain suggestions" });

    }

  },



  getKeywordsSuggestions: async (req, res) => {

    try {

      const { query } = req.query;

      if (!query || query.length < 2) {

        return res.status(200).json({ suggestions: [] });

      }

      const startTime = Date.now();

      const esQuery = {

        index: "contacts_search",

        body: {

          size: 30,

          _source: ["keywords"],

          query: {

            wildcard: {

              keywords: { value: `*${query}*`, case_insensitive: true }

            }

          }

        }

      };

      const response = await esClient.search(esQuery);

      const keywords = response.hits.hits

        .flatMap(hit => Array.isArray(hit._source.keywords) ? hit._source.keywords : [])

        .filter((v, i, a) => a.indexOf(v) === i)

        .slice(0, 10);

      const duration = Date.now() - startTime;

      console.log(`[Keywords Suggestions] Query: "${query}" | Duration: ${duration}ms | Results: ${keywords.length}`);

      res.status(200).json({ suggestions: keywords });

    } catch (error) {

      console.error("Error fetching keywords suggestions:", error);

      res.status(500).json({ error: "Failed to fetch keywords suggestions" });

    }

  },



  getIndustrySuggestions: async (req, res) => {

    try {

      const { query } = req.query;

      if (!query || query.length < 2) {

        return res.status(200).json({ suggestions: [] });

      }



      const startTime = Date.now();



      // Search for industries using substring wildcard on keyword field (supports terms agg)

      const esQuery = {

        index: "contacts_search",

        body: {

          size: 0,

          query: {

            wildcard: {

              "industry.keyword": {

                value: `*${query}*`,

                case_insensitive: true

              }

            }

          },

          aggs: {

            industries: {

              terms: {

                field: "industry.keyword",

                size: 10,

                min_doc_count: 1

              }

            }

          }

        }

      };



      const response = await esClient.search(esQuery);

      const suggestions = response.aggregations?.industries?.buckets?.map(bucket => bucket.key) || [];



      const duration = Date.now() - startTime;

      console.log(`[Industry Suggestions] Query: "${query}" | Duration: ${duration}ms | Results: ${suggestions.length}`);



      res.status(200).json({ suggestions });

    } catch (error) {

      console.error("Error fetching industry suggestions:", error);

      res.status(500).json({ error: "Failed to fetch industry suggestions" });

    }

  },

  getPersonNameSuggestions: async (req, res) => {
    try {
      const { query } = req.query;
      if (!query || query.length < 2) {
        return res.status(200).json({ suggestions: [] });
      }
      const startTime = Date.now();

      const esQuery = {
        index: "contacts_search",
        body: {
          size: 30,
          _source: ["full_name"],
          query: {
            wildcard: {
              full_name: { value: `*${query}*`, case_insensitive: true }
            }
          }
        }
      };

      const response = await esClient.search(esQuery);
      const names = response.hits.hits
        .map(hit => hit._source.full_name)
        .filter(Boolean)
        .filter((v, i, a) => a.indexOf(v) === i)
        .slice(0, 10);

      const duration = Date.now() - startTime;
      console.log(`[Name Suggestions] Query: "${query}" | Duration: ${duration}ms | Results: ${names.length}`);

      res.status(200).json({ suggestions: names });
    } catch (error) {
      console.error("Error fetching name suggestions:", error);
      res.status(500).json({ error: "Failed to fetch name suggestions" });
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

        visibleColumns: sharedSearch.visibleColumns,

      });

    } catch (error) {

      console.error("Error retrieving share state:", error);

      res.status(500).json({ error: "Failed to retrieve share state" });

    }

  },

  /**
   * Get unique companies count using Elasticsearch aggregations
   * PRIORITY: organization_domain.keyword > organization_id.keyword > company_name.keyword
   * Requires reindexed data with .keyword subfields
   */
  getUniqueCompaniesCount: async (req, res) => {
    try {
      const { filters = {}, exact = false } = req.body;
      const { normalizeCompanyName } = require("../utils/companyDeduplication");

      // Build base query - records with valid company identifiers
      const baseQuery = {
        bool: {
          should: [
            { exists: { field: "company_name" } },
            { exists: { field: "organization_name" } }
          ],
          minimum_should_match: 1,
          filter: []
        }
      };

      // Apply additional filters (handles both string and array values)
      const toArray = (v) => Array.isArray(v) ? v : (v != null ? [v] : []);

      if (filters.organizationName || filters.company) {
        const companyFilter = filters.organizationName || filters.company;
        const values = toArray(companyFilter);
        const should = values.flatMap(v => {
          const clauses = [
            { wildcard: { "company_name": { value: `*${v}*` } } },
            { wildcard: { "company_name.keyword": { value: `*${v}*` } } }
          ];
          if (v.includes(".")) {
            clauses.push({ wildcard: { "company_domain.keyword": { value: `*${v}*` } } });
            clauses.push({ wildcard: { "company_website": { value: `*${v}*` } } });
          }
          return clauses;
        });
        baseQuery.bool.filter.push({ bool: { should, minimum_should_match: 1 } });
      }

      if (filters.organizationDomain) {
        const extractDomainFromInput = (input) => {
          if (!input) return input;
          const trimmed = String(input).trim();
          if (!trimmed.includes(".") && !trimmed.startsWith("http")) return trimmed;
          try {
            let urlStr = trimmed;
            if (!urlStr.startsWith("http://") && !urlStr.startsWith("https://")) {
              urlStr = "https://" + urlStr;
            }
            const url = new URL(urlStr);
            return url.hostname.replace(/^www\./, "");
          } catch {
            const match = trimmed.match(/(?:https?:\/\/)?(?:www\.)?([^/?]+)/i);
            return match ? match[1].replace(/^www\./, "") : trimmed;
          }
        };
        const values = toArray(filters.organizationDomain).map(extractDomainFromInput);
        const should = values.flatMap(v => [
          { wildcard: { "company_domain.keyword": { value: `*${v}*` } } },
          { wildcard: { "company_website": { value: `*${v}*` } } }
        ]);
        baseQuery.bool.filter.push({ bool: { should, minimum_should_match: 1 } });
      }

      if (filters.industry) {
        const values = toArray(filters.industry);
        const should = values.flatMap(v => {
          return [
            { wildcard: { "industry.keyword": { value: `*${v}*`, case_insensitive: true } } }
          ];
        });
        baseQuery.bool.filter.push({ bool: { should, minimum_should_match: 1 } });
      }

      if (filters.location) {
        const values = toArray(filters.location);
        const should = values.flatMap(v => [
          { wildcard: { "company_city": { value: `*${v}*` } } },
          { wildcard: { "company_state": { value: `*${v}*` } } },
          { wildcard: { "company_country": { value: `*${v}*` } } },
          { wildcard: { "company_postal_code": { value: `*${v}*` } } },
          { wildcard: { "postal_code": { value: `*${v}*` } } },
        ]);
        baseQuery.bool.filter.push({ bool: { should, minimum_should_match: 1 } });
      }

      if (filters.cityState) {
        const values = toArray(filters.cityState);
        const should = values.flatMap(v => [
          { wildcard: { "company_city": { value: `*${v}*` } } },
          { wildcard: { "company_state": { value: `*${v}*` } } },
        ]);
        baseQuery.bool.filter.push({ bool: { should, minimum_should_match: 1 } });
      }

      if (filters.country) {
        const values = toArray(filters.country);
        const should = values.map(v => ({ match: { "company_country": v } }));
        baseQuery.bool.filter.push({ bool: { should, minimum_should_match: 1 } });
      }

      if (filters.zip) {
        const values = toArray(filters.zip);
        const should = values.flatMap(v => [
          { wildcard: { "company_postal_code": { value: `*${v}*` } } },
          { wildcard: { "postal_code": { value: `*${v}*` } } },
        ]);
        baseQuery.bool.filter.push({ bool: { should, minimum_should_match: 1 } });
      }

      if (filters.employeeRange) {
        const values = toArray(filters.employeeRange);
        const rangeQueries = values.map(range => {
          const cleanStr = String(range).replace(/\s/g, "").trim();
          const rParams = {};
          if (cleanStr.includes("andmore") || cleanStr.includes("+")) {
            const numStr = cleanStr.replace("andmore", "").replace("+", "");
            const num = parseFloat(numStr);
            if (!isNaN(num)) rParams.gte = num;
          } else if (cleanStr.includes("-")) {
            const parts = cleanStr.split("-").filter(p => p.trim());
            if (parts.length === 2) {
              const minVal = parseFloat(parts[0]);
              const maxVal = parseFloat(parts[1]);
              if (!isNaN(minVal)) rParams.gte = minVal;
              if (!isNaN(maxVal)) rParams.lte = maxVal;
            }
          }
          if (Object.keys(rParams).length > 0) {
            return { range: { "employee_count": rParams } };
          }
          return null;
        }).filter(Boolean);
        if (rangeQueries.length > 0) {
          baseQuery.bool.filter.push({ bool: { should: rangeQueries, minimum_should_match: 1 } });
        }
      }

      // Match the main search endpoint: records must have a company_name
      if (filters.hasCompany === true || filters.hasCompany === "true") {
        baseQuery.bool.filter.push({ exists: { field: "company_name" } });
      }

      if (filters.keywords) {
        const values = toArray(filters.keywords);
        const should = values.map(v => ({
          match: { "keywords": { query: v, operator: "and" } },
        }));
        baseQuery.bool.filter.push({ bool: { should, minimum_should_match: 1 } });
      }

      let total;

      if (exact) {
        // EXACT count using composite aggregation        
        const uniqueCompanies = new Map(); // key -> { domain, id, name }
        let afterKey = null;
        let hasMore = true;
        let iterations = 0;
        const MAX_ITERATIONS = 500;

        // Process in priority order: domain -> id -> name
        while (hasMore && iterations < MAX_ITERATIONS) {
          iterations++;

          const response = await esClient.search({
            index: "contacts_search",
            size: 0,
            body: {
              query: baseQuery,
              aggs: {
                companies: {
                  composite: {
                    size: 10000,
                sources: [
                  {
                    by_domain: {
                      terms: {
                        field: "company_domain.keyword",
                        missing_bucket: true
                      }
                    }
                  },
                  {
                    by_id: {
                      terms: {
                        field: "organization_id.keyword",
                        missing_bucket: true
                      }
                    }
                  },
                  {
                    by_name: {
                      terms: {
                        field: "company_name.keyword",
                        missing_bucket: true
                      }
                    }
                  }
                ],
                    ...(afterKey ? { after: afterKey } : {})
                  }
                }
              }
            }
          });

          const buckets = response.aggregations?.companies?.buckets || [];
          
          buckets.forEach(bucket => {
            const domain = bucket.key.by_domain;
            const id = bucket.key.by_id;
            const name = bucket.key.by_name;

            // Priority: domain > id > normalized name
            let dedupKey = null;
            let source = null;

            if (domain && domain !== "[missing]") {
              dedupKey = `domain:${domain.toLowerCase()}`;
              source = { domain };
            } else if (id && id !== "[missing]") {
              dedupKey = `id:${id}`;
              source = { id };
            } else if (name && name !== "[missing]") {
              const normalized = normalizeCompanyName(name);
              if (normalized) {
                dedupKey = `name:${normalized}`;
                source = { name, normalized };
              }
            }

            if (dedupKey && !uniqueCompanies.has(dedupKey)) {
              uniqueCompanies.set(dedupKey, source);
            }
          });

          afterKey = response.aggregations?.companies?.after_key;
          hasMore = !!afterKey && buckets.length === 10000;

          if (iterations % 10 === 0) {
          }
        }

        total = uniqueCompanies.size;

      } else {
        // Get total matching contacts (the search endpoint also loads up to 1000 contacts,
        // and the client-side deduplicates those. This endpoint provides the total available
        // contacts count, while unique company counts are computed client-side.)
        const countResponse = await esClient.count({
          index: "contacts_search",
          query: baseQuery
        });

        total = countResponse?.count || 0;
      }

      // ── Companies Index Count ──────────────────────────────────────────
      // The "companies" ES index has ~2.2M unique company documents. Query
      // it with the same sidebar filters to get the true unique company total.
      let companiesTotal = 0;
      try {
        const companyFilterClauses = [];
        if (filters.organizationName || filters.company) {
          const companyFilter = filters.organizationName || filters.company;
          const values = toArray(companyFilter);
          const should = values.flatMap(v => {
            const lower = v.toLowerCase();
            const clauses = [
              { wildcard: { "organization_name": { value: `*${lower}*` } } },
              { wildcard: { "organization_name.keyword": { value: `*${v}*` } } },
              { wildcard: { "company_name": { value: `*${lower}*` } } },
              { wildcard: { "company_name.keyword": { value: `*${v}*` } } }
            ];
            if (v.includes(".")) {
              clauses.push({ wildcard: { "domain.keyword": { value: `*${v}*` } } });
            }
            return clauses;
          });
          companyFilterClauses.push({ bool: { should, minimum_should_match: 1 } });
        }
        if (filters.location) {
          const values = toArray(filters.location);
          const should = values.flatMap(v => {
            const lower = v.toLowerCase();
            return [
              { wildcard: { "location": { value: `*${lower}*` } } },
              { wildcard: { "location.keyword": { value: `*${v}*` } } }
            ];
          });
          companyFilterClauses.push({ bool: { should, minimum_should_match: 1 } });
        }
        if (filters.industry) {
          const values = toArray(filters.industry);
          const should = values.flatMap(v => {
            const lower = v.toLowerCase();
            return [
              { wildcard: { "industry": { value: `*${lower}*` } } },
              { term: { "industry.keyword": v } }
            ];
          });
          companyFilterClauses.push({ bool: { should, minimum_should_match: 1 } });
        }
        if (filters.cityState) {
          const values = toArray(filters.cityState);
          const should = values.flatMap(v => {
            const lower = v.toLowerCase();
            return [
              { wildcard: { "company_city": { value: `*${lower}*` } } },
              { wildcard: { "company_state": { value: `*${lower}*` } } },
            ];
          });
          companyFilterClauses.push({ bool: { should, minimum_should_match: 1 } });
        }
        if (filters.country) {
          const values = toArray(filters.country);
          const should = values.flatMap(v => {
            const lower = v.toLowerCase();
            return [
              { wildcard: { "company_country": { value: `*${lower}*` } } },
            ];
          });
          companyFilterClauses.push({ bool: { should, minimum_should_match: 1 } });
        }
        if (filters.zip) {
          const values = toArray(filters.zip);
          const should = values.flatMap(v => {
            const lower = v.toLowerCase();
            return [
              { wildcard: { "company_postal_code": { value: `*${lower}*` } } },
            ];
          });
          companyFilterClauses.push({ bool: { should, minimum_should_match: 1 } });
        }
        if (filters.employeeRange) {
          const values = toArray(filters.employeeRange);
          const should = values.map(v => ({ term: { "employee_range.keyword": v } }));
          companyFilterClauses.push({ bool: { should, minimum_should_match: 1 } });
        }
        if (filters.keywords) {
          const values = toArray(filters.keywords);
          const should = values.flatMap(v => {
            const words = v.toLowerCase().split(/\s+/).filter(Boolean);
            return words.map(word => ({
              wildcard: { "keywords": { value: `*${word}*`, case_insensitive: true } },
            }));
          });
          companyFilterClauses.push({ bool: { should: should.length > 0 ? should : [{ wildcard: { "keywords": { value: "*", case_insensitive: true } } }], minimum_should_match: should.length > 0 ? should.length : 1 } });
        }

        const companiesQuery = companyFilterClauses.length > 0
          ? { bool: { filter: companyFilterClauses } }
          : undefined;

        if (companiesQuery && filters.organizationName) {
          console.log("[Companies Count] organizationName filter:", JSON.stringify(filters.organizationName));
          console.log("[Companies Count] should clauses:", JSON.stringify(companyFilterClauses[0]?.bool?.should?.length || 0));
        }
        const companiesResult = await esClient.count({
          index: "companies",
          ...(companiesQuery ? { query: companiesQuery } : {})
        });
        companiesTotal = companiesResult?.count || 0;
        if (filters.organizationName) {
          console.log("[Companies Count] companies_total:", companiesTotal);
        }

      } catch (companiesErr) {
        console.error("[Companies Count] Error querying companies index:", companiesErr.message);
        companiesTotal = 0;
      }

      // Get saved count — cross-reference SavedCompanies IDs against contacts_search
      // with the same active filters, so Saved only counts matching saved items.
      // (companyId in SavedCompanies = contacts_search _id, not companies index _id)
      const userId = req.workspaceOwner;
      const SavedCompanies = require("../models/SavedCompanies");
      const savedDocs = await SavedCompanies.find({ userId }).select("companyId").lean();
      const savedIds = savedDocs.map(d => d.companyId).filter(Boolean);
      let bestSaved = 0;
      if (savedIds.length > 0) {
        const savedQuery = {
          bool: { filter: [...baseQuery.bool.filter, { terms: { _id: savedIds } }] },
        };
        try {
          const result = await esClient.count({ index: "contacts_search", query: savedQuery });
          bestSaved = result?.count || 0;
        } catch {
          bestSaved = 0;
        }
      }

      res.status(200).json({
        contacts_total: total,
        companies_total: companiesTotal,
        saved: bestSaved,
        exact,
        _debug: exact ? null : {
          method: "companies_index_count",
          note: `contacts_total=${total} (contacts_search), companies_total=${companiesTotal} (companies index), saved=${bestSaved} (companies index)`
        }
      });

    } catch (error) {
      console.error("Error getting unique companies count:", error);
      
      // Provide useful error context
      console.error("Full error:", error);
      
      res.status(500).json({ error: "Failed to get companies count", details: error.message });
    }
  },

  // Get exact unique companies count
  getExactUniqueCompaniesCount: async (req, res) => {
    try {
      req.body.exact = true;
      return await searchController.getUniqueCompaniesCount(req, res);
    } catch (error) {
      console.error("Error getting exact companies count:", error);
      res.status(500).json({ error: "Failed to get exact count", details: error.message });
    }
  },

};



module.exports = searchController;

