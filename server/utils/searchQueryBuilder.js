const parseNumber = require("./parseNumber");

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

const toProperCase = (v) => String(v).replace(/\b\w/g, (c) => c.toUpperCase());
const toLower = (v) => String(v).toLowerCase();

const fieldConfig = {
  countries: { type: "keyword", esField: "country", transform: toProperCase, useKeywordSuffix: false },
  emailStatus: { type: "keyword", esField: "email_status", transform: toProperCase, useKeywordSuffix: false },
  gender: { type: "keyword", esField: "person_gender", transform: toProperCase, useKeywordSuffix: false },
  city: { type: "wildcard", esField: "city", useKeywordSuffix: false },
  zip: { type: "wildcard", esField: "postal_code", useKeywordSuffix: false },
  seniority: { type: "keyword", esField: "seniority", transform: toLower, useKeywordSuffix: false },
  industry: { type: "keyword", esField: "industry", transform: toLower, useKeywordSuffix: true },
  jobTitle: { type: "match_phrase", esField: "title", arrayMode: "should" },
  organizationName: { type: "match_phrase_prefix", esField: "company_name" },
  organization_name: { type: "match_phrase_prefix", esField: "company_name" },
  personName: { type: "match_phrase_prefix", esField: "full_name" },
  person_name: { type: "match_phrase_prefix", esField: "full_name" },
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

const buildBaseQuery = (filters = {}) => {
  // NOTE: All query clauses are placed in filter context.
  // This app does not need BM25 relevance scoring (lead filtering, not search ranking),
  // so filter context allows ES to cache bitmaps and skip scoring computation entirely.
  const filter = [];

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
        // Wrapped in constant_score to prevent BM25 scoring overhead.
        // We only need a yes/no boolean match for filtering leads.
        const targetField = config.esField || key;
        if (config.arrayMode === "should") {
          filter.push({
            bool: {
              should: validValues.map((v) => ({
                constant_score: {
                  filter: { match_phrase: { [targetField]: v } },
                  boost: 0,
                },
              })),
              minimum_should_match: 1,
            },
          });
        }
        break;
      }
      case "match_phrase_prefix": {
        // Wrapped in constant_score — prefix queries don't need scoring in a filter app.
        const targetField = config.esField || key;
        if (validValues[0].length > 2) {
          filter.push({
            constant_score: {
              filter: { match_phrase_prefix: { [targetField]: validValues[0] } },
              boost: 0,
            },
          });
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
                const targetKeywordField = config.rangeKeywordField || `${key}.keyword`;
                return { term: { [targetKeywordField]: "Unknown" } };
              }

              const rParams = {};
              
              if (cleanStr.includes("andmore")) {
                const numStr = cleanStr.replace("andmore", "");
                rParams.gte = parseNumber(numStr) / divider;
              } else if (cleanStr.includes("-")) {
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

              Object.keys(rParams).forEach((k) => {
                if (Number.isNaN(rParams[k])) {
                  delete rParams[k];
                }
              });

              if (Object.keys(rParams).length > 0) {
                if (key === "employeeRange") {
                  // console.log(`[Range Parse] ${key}: "${range}" → ${JSON.stringify(rParams)}`);
                }
                return { range: { [esFieldName]: rParams } };
              }
              return null;
            }
          })
          .filter(Boolean);

        if (rangeQueries.length > 0) {
          if (key === "employeeRange") {
            // console.log(`[Range Query] ${key} - Combined ${rangeQueries.length} ranges with OR logic`);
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

  return {
    bool: {
      // No must clauses → no scoring overhead. match_all is implicit when filter is present.
      filter: filter.length > 0 ? filter : [],
    },
  };
};

const buildEffectiveQuery = (baseEsQuery, viewType, savedContactIds = []) => {
  const viewTypeNormalized = (viewType || "total").toLowerCase();
  const baseFilters = baseEsQuery.bool?.filter || [];

  // Fallback to match_all when no user-defined filters exist
  if (baseFilters.length === 0 && viewTypeNormalized === "total") {
    return { match_all: {} };
  }

  if (viewTypeNormalized === "saved") {
    return {
      bool: {
        filter: [
          ...baseFilters,
          { ids: { values: savedContactIds } },
        ],
      },
    };
  }

  if (viewTypeNormalized === "new") {
    return {
      bool: {
        filter: baseFilters,
        must_not: savedContactIds.length > 0 ? [{ ids: { values: savedContactIds } }] : [],
      },
    };
  }

  // "total" view — use the base query as-is
  return baseEsQuery;
};

module.exports = {
  generateCacheKey,
  buildBaseQuery,
  buildEffectiveQuery,
  fieldConfig
};
