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

      if (!query || query.length < 2) {

        return res.status(200).json({ suggestions: [] });

      }



      const startTime = Date.now();



      // Search across company_city, company_state, company_country, and postal code fields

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

                      value: `${query}*`,

                      case_insensitive: true

                    }

                  }

                },

                {

                  wildcard: {

                    "company_zip": {

                      value: `${query}*`,

                      case_insensitive: true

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

                size: 5,

                min_doc_count: 1

              }

            },

            states: {

              terms: {

                field: "company_state",

                size: 3,

                min_doc_count: 1

              }

            },

            countries: {

              terms: {

                field: "company_country",

                size: 5,

                min_doc_count: 1

              }

            },

            postal_codes: {

              terms: {

                field: "company_postal_code",

                size: 3,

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

      const suggestions = [...cityBuckets, ...stateBuckets, ...countryBuckets, ...postalBuckets];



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

      const { query } = req.query;

      if (!query || query.length < 2) {

        return res.status(200).json({ suggestions: [] });

      }



      const startTime = Date.now();



      // Use aggregation to get company names with domains

      const esQuery = {

        index: "contacts_search",

        body: {

          size: 0,

          query: {

            wildcard: {

              "company_name.keyword": {

                value: `${query}*`,

                case_insensitive: true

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

                domains: {

                  terms: {

                    field: "company_domain",

                    size: 1,

                    min_doc_count: 1

                  }

                }

              }

            }

          }

        }

      };



      const response = await esClient.search(esQuery);

      const companyBuckets = response.aggregations.companies.buckets;



      // Format suggestions with company name and domain

      const suggestions = companyBuckets.map(bucket => ({

        name: bucket.key,

        domain: bucket.domains.buckets[0]?.key || '',

        employeeCount: bucket.doc_count

      }));



      const duration = Date.now() - startTime;

      console.log(`[Company Domain Suggestions] Query: "${query}" | Duration: ${duration}ms | Results: ${suggestions.length}`);

      console.log(`[Company Domain Suggestions] Sample results:`, suggestions.slice(0, 3));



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



      // Search for keywords using prefix wildcard for better performance

      const esQuery = {

        index: "contacts_search",

        body: {

          size: 0,

          query: {

            wildcard: {

              "keywords": {

                value: `${query}*`,

                case_insensitive: true

              }

            }

          },

          aggs: {

            keywords: {

              terms: {

                field: "keywords",

                size: 10,

                min_doc_count: 1

              }

            }

          }

        }

      };



      const response = await esClient.search(esQuery);

      const suggestions = response.aggregations?.keywords?.buckets?.map(bucket => bucket.key) || [];



      const duration = Date.now() - startTime;

      console.log(`[Keywords Suggestions] Query: "${query}" | Duration: ${duration}ms | Results: ${suggestions.length}`);



      res.status(200).json({ suggestions });

    } catch (error) {

      console.error("Error fetching keywords suggestions:", error);

      res.status(500).json({ error: "Failed to fetch keywords suggestions" });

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

};



module.exports = searchController;

