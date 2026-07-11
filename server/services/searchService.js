const { performance } = require("perf_hooks");
const mongoose = require("mongoose");
const contacts_v5 = require("../models/Contacts");
const SavedItem = require("../models/SavedItem");
const SavedContacts = require("../models/SavedContacts");
const redisClient = require("../redisClient.js");
const CompaniesCache = require("../models/CompaniesCache");
const logger = require("../utils/logger");
const parseNumber = require("../utils/parseNumber");
const { getTotalCount } = require("../utils/totalCountCache");
const { generateCacheKey, fieldConfig } = require("../utils/searchQueryBuilder");

// ── ES→MongoDB field name mapping ─────────────────────────────────────────
// Maps ES field names (used in fieldConfig) to the actual MongoDB _source
// document field names. The MongoDB data uses snake_case throughout.
const esToMongoField = {
  company_country:              'person_location_country',
  company_city:                 'person_location_city',
  company_state:                'person_location_state',
  company_postal_code:          'person_location_postal_code',
  postal_code:                  'person_location_postal_code',
  email_status:                 'person_email_status_cd',
  person_gender:                'person_gender',
  seniority:                    'person_seniority',
  title:                        'person_title',
  email:                        'person_email',
  email_domain:                 'person_email_domain',
  linkedin_url:                 'person_linkedin_url',
  person_linkedin_url:          'person_linkedin_url',
  company_name:                 'organization_name',
  organization_name:            'organization_name',
  company_domain:               'organization_domain',
  organization_domain:          'organization_domain',
  company_linkedin_url:         'organization_linkedin_url',
  organization_linkedin_url:    'organization_linkedin_url',
  company_website:              'organization_website_url',
  website:                      'organization_website_url',
  industry:                     'organization_industries',
  technologies:                 'organization_current_technologies',
  keywords:                     'organization_keywords',
  employee_count:               'organization_num_current_employees',
  employee_range:               'organization_num_current_employees',
  revenue:                      'organization_revenue_in_thousands_int',
  revenue_range:                'organization_revenue_in_thousands_int',
  founded_year:                 'organization_founded_year',
  organization_founded_year:    'organization_founded_year',
  job_functions:                'job_functions',
  mobile_phone:                 'person_phone',
  company_phone:                'organization_phone',
  company_address:              'organization_hq_location_city',
  facebook_url:                 'organization_facebook_url',
  twitter_url:                  'organization_twitter_url',
};

const toMongoPath = (esField) => {
  // Strip .keyword suffix used in ES field references (e.g. "company_name.keyword")
  const cleanField = esField.replace(/\.keyword$/, '');
  const camel = esToMongoField[cleanField] || cleanField;
  return `_source.${camel}`;
};

// ── Build a MongoDB query from the fieldConfig filter definitions ─────────
function buildMongoQuery(filters, viewType, savedContactIds, listContactIds, excludedFilters = {}) {
  const conditions = [];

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
        const esField = config.esField || key;
        conditions.push({ [toMongoPath(esField)]: { $in: processed } });
        break;
      }
      case "wildcard": {
        const should = [];
        const targetEsFields = config.esFields || (config.esField ? [config.esField] : [key]);
        for (const val of validValues) {
          const q = config.transform ? config.transform(val) : val;
          if (config.usePrefix) {
            const prefix = String(config.caseInsensitive ? q.toLowerCase() : q);
            for (const esField of targetEsFields) {
              should.push({ [toMongoPath(esField)]: { $gte: prefix, $lt: prefix + '\uffff' } });
            }
            continue;
          }
          // Non-prefix wildcard (substring/suffix): no current filter uses this path.
          // $regex is broken by Classic Engine (forceClassicEngine) — returns 0.
          // If a new filter needs this, convert to $expr: { $regexMatch: ... }.
          const pattern = config.useSuffix ? `${escapeRegex(q)}$` : escapeRegex(q);
          const regex = new RegExp(pattern, config.caseInsensitive ? 'i' : '');
          for (const esField of targetEsFields) {
            should.push({ [toMongoPath(esField)]: { $regex: regex } });
          }
        }
        if (should.length) conditions.push({ $or: should });
        break;
      }
      case "match":
      case "match_phrase": {
        const esField = config.esField || key;
        const should = validValues.map(v => {
          if (config.usePrefix) {
            const prefix = String(config.caseInsensitive ? v.toLowerCase() : v);
            return { [toMongoPath(esField)]: { $gte: prefix, $lt: prefix + '\uffff' } };
          }
          // Non-prefix match/match_phrase (substring): no current filter uses this path.
          // $regex is broken by Classic Engine — returns 0.
          const query = { $regex: escapeRegex(v) };
          if (config.caseInsensitive) query.$options = 'i';
          return { [toMongoPath(esField)]: query };
        });
        if (should.length === 1) conditions.push(should[0]);
        else conditions.push({ $or: should });
        break;
      }
      case "match_phrase_prefix": {
        const esField = config.esField || key;
        if (validValues[0].length > 2) {
          if (esField === "full_name") {
            const input = validValues[0].trim().toLowerCase();
            const words = input.split(/\s+/).filter(Boolean);
            if (words.length === 1) {
              conditions.push({
                $or: [
                  { '_source.person_first_name_unanalyzed': { $gte: words[0], $lt: words[0] + '\uffff' } },
                  { '_source.person_last_name_unanalyzed':  { $gte: words[0], $lt: words[0] + '\uffff' } },
                ]
              });
            } else {
              const firstPrefix = words[0];
              const lastPrefix = words.slice(1).join(' ');
              const andClauses = [
                { '_source.person_first_name_unanalyzed': { $gte: firstPrefix, $lt: firstPrefix + '\uffff' } },
              ];
              if (lastPrefix) {
                andClauses.push({ '_source.person_last_name_unanalyzed': { $gte: lastPrefix, $lt: lastPrefix + '\uffff' } });
              }
              conditions.push({ $and: andClauses });
            }
          } else {
            const pattern = validValues[0].trim().toLowerCase();
            conditions.push({ [toMongoPath(esField)]: { $gte: pattern, $lt: pattern + '\uffff' } });
          }
        }
        break;
      }
      case "range": {
        const esField = config.esField || key;
        const divider = config.divider || 1;
        const rangeConditions = validValues.map(range => {
          if (typeof range === "object") {
            const cond = {};
            if (range.gte != null) cond.$gte = Number(range.gte) / divider;
            if (range.lte != null) cond.$lte = Number(range.lte) / divider;
            if (range.gt != null) cond.$gt = Number(range.gt) / divider;
            if (range.lt != null) cond.$lt = Number(range.lt) / divider;
            return Object.keys(cond).length ? { [toMongoPath(esField)]: cond } : null;
          }
          const cleanStr = String(range).replace(/[\$,€£\s]/g, "").trim();
          if (cleanStr.toUpperCase() === "UNKNOWN") {
            const kwField = config.rangeKeywordField || `${key}.keyword`;
            return { [toMongoPath(kwField)]: "Unknown" };
          }
          const cond = {};
          if (cleanStr.includes("andmore")) {
            cond.$gte = parseNumber(cleanStr.replace("andmore", "")) / divider;
          } else if (cleanStr.includes("-")) {
            const parts = cleanStr.split("-").filter(p => p.trim());
            if (parts.length === 2) {
              const minVal = parseNumber(parts[0]);
              const maxVal = parseNumber(parts[1]);
              if (!Number.isNaN(minVal)) cond.$gte = minVal / divider;
              if (!Number.isNaN(maxVal)) cond.$lte = maxVal / divider;
            }
          } else if (cleanStr.startsWith(">=")) {
            cond.$gte = parseNumber(cleanStr.slice(2)) / divider;
          } else if (cleanStr.startsWith("<=")) {
            cond.$lte = parseNumber(cleanStr.slice(2)) / divider;
          } else if (cleanStr.startsWith(">")) {
            cond.$gt = parseNumber(cleanStr.slice(1)) / divider;
          } else if (cleanStr.startsWith("<")) {
            cond.$lt = parseNumber(cleanStr.slice(1)) / divider;
          }
          Object.keys(cond).forEach(k => { if (Number.isNaN(cond[k])) delete cond[k]; });
          return Object.keys(cond).length ? { [toMongoPath(esField)]: cond } : null;
        }).filter(Boolean);
        if (rangeConditions.length) conditions.push({ $or: rangeConditions });
        break;
      }
      case "location_search":
      case "zip_search": {
        // If city or zip filters are already set, skip the broader location_search
        // to avoid compounding $or clauses that force getFilterIndex to bail.
        // city and zip are more selective than a free-text location prefix.
        if (key === "location" &&
            (Array.isArray(filters.city) && filters.city.length > 0 ||
             Array.isArray(filters.zip) && filters.zip.length > 0)) {
          break;
        }
        const targetEsFields = config.esFields || [config.esField];
        const should = [];
        for (const val of validValues) {
          const prefix = val;
          const orClause = targetEsFields.map(esField => ({
            [toMongoPath(esField)]: { $gte: prefix, $lt: prefix + '\uffff' }
          }));
          should.push({ $or: orClause });
        }
        if (should.length) conditions.push({ $or: should });
        break;
      }
      case "domain_match": {
        const esField = config.esField || key;
        const should = [];
        for (const val of validValues) {
          const prefix = val;
          should.push(
            { [toMongoPath(esField)]: { $gte: prefix, $lt: prefix + '\uffff' } },
            { [toMongoPath("company_website")]: { $gte: prefix, $lt: prefix + '\uffff' } }
          );
        }
        if (should.length) conditions.push({ $or: should });
        break;
      }
      case "exists": {
        const targetEsFields = config.esFields || [config.esField];
        const should = targetEsFields.map(esField => ({
          [toMongoPath(esField)]: { $exists: true, $ne: null }
        }));
        conditions.push({ $or: should });
        break;
      }
    }
  });

  // ── Excluded filters ────────────────────────────────────────────────────
  Object.entries(excludedFilters).forEach(([key, values]) => {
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
        const esField = config.esField || key;
        conditions.push({ [toMongoPath(esField)]: { $nin: processed } });
        break;
      }
      case "wildcard": {
        const should = [];
        const targetEsFields = config.esFields || (config.esField ? [config.esField] : [key]);
        for (const val of validValues) {
          const q = config.transform ? config.transform(val) : val;
          if (config.usePrefix) {
            const prefix = String(config.caseInsensitive ? q.toLowerCase() : q);
            for (const esField of targetEsFields) {
              should.push({ [toMongoPath(esField)]: { $not: { $gte: prefix, $lt: prefix + '\uffff' } } });
            }
            continue;
          }
          // Non-prefix wildcard (substring/suffix): no current filter uses this path.
          // $regex is broken by Classic Engine — returns 0.
          const pattern = config.useSuffix ? `${escapeRegex(q)}$` : escapeRegex(q);
          const regex = new RegExp(pattern, config.caseInsensitive ? 'i' : '');
          for (const esField of targetEsFields) {
            should.push({ [toMongoPath(esField)]: { $not: { $regex: regex } } });
          }
        }
        if (should.length) conditions.push({ $and: should });
        break;
      }
      case "match":
      case "match_phrase": {
        const esField = config.esField || key;
        const should = validValues.map(v => {
          if (config.usePrefix) {
            const prefix = String(config.caseInsensitive ? v.toLowerCase() : v);
            return { [toMongoPath(esField)]: { $not: { $gte: prefix, $lt: prefix + '\uffff' } } };
          }
          // Non-prefix match/match_phrase (substring): no current filter uses this path.
          // $regex is broken by Classic Engine — returns 0.
          return { [toMongoPath(esField)]: { $not: { $regex: escapeRegex(v), $options: config.caseInsensitive ? 'i' : '' } } };
        });
        conditions.push({ $and: should });
        break;
      }
      case "range": {
        const esField = config.esField || key;
        const divider = config.divider || 1;
        const rangeConditions = validValues.map(range => {
          if (typeof range === "object") {
            const cond = {};
            if (range.gte != null) cond.$gte = Number(range.gte) / divider;
            if (range.lte != null) cond.$lte = Number(range.lte) / divider;
            if (range.gt != null) cond.$gt = Number(range.gt) / divider;
            if (range.lt != null) cond.$lt = Number(range.lt) / divider;
            return Object.keys(cond).length ? { [toMongoPath(esField)]: cond } : null;
          }
          const cleanStr = String(range).replace(/[\$,€£\s]/g, "").trim();
          if (cleanStr.toUpperCase() === "UNKNOWN") {
            const kwField = config.rangeKeywordField || `${key}.keyword`;
            return { [toMongoPath(kwField)]: "Unknown" };
          }
          const cond = {};
          if (cleanStr.includes("andmore")) {
            cond.$gte = parseNumber(cleanStr.replace("andmore", "")) / divider;
          } else if (cleanStr.includes("-")) {
            const parts = cleanStr.split("-").filter(p => p.trim());
            if (parts.length === 2) {
              const minVal = parseNumber(parts[0]);
              const maxVal = parseNumber(parts[1]);
              if (!Number.isNaN(minVal)) cond.$gte = minVal / divider;
              if (!Number.isNaN(maxVal)) cond.$lte = maxVal / divider;
            }
          } else if (cleanStr.startsWith(">=")) {
            cond.$gte = parseNumber(cleanStr.slice(2)) / divider;
          } else if (cleanStr.startsWith("<=")) {
            cond.$lte = parseNumber(cleanStr.slice(2)) / divider;
          } else if (cleanStr.startsWith(">")) {
            cond.$gt = parseNumber(cleanStr.slice(1)) / divider;
          } else if (cleanStr.startsWith("<")) {
            cond.$lt = parseNumber(cleanStr.slice(1)) / divider;
          }
          Object.keys(cond).forEach(k => { if (Number.isNaN(cond[k])) delete cond[k]; });
          return Object.keys(cond).length ? { [toMongoPath(esField)]: cond } : null;
        }).filter(Boolean);
        if (rangeConditions.length) conditions.push({ $nor: rangeConditions });
        break;
      }
      case "location_search":
      case "zip_search": {
        const targetEsFields = config.esFields || [config.esField];
        const should = [];
        for (const val of validValues) {
          const orClause = targetEsFields.map(esField => ({
            [toMongoPath(esField)]: { $not: { $gte: val, $lt: val + '\uffff' } }
          }));
          should.push({ $and: orClause });
        }
        if (should.length) conditions.push({ $and: should });
        break;
      }
      case "domain_match": {
        const esField = config.esField || key;
        const should = [];
        for (const val of validValues) {
          should.push(
            { [toMongoPath(esField)]: { $not: { $gte: val, $lt: val + '\uffff' } } },
            { [toMongoPath("company_website")]: { $not: { $gte: val, $lt: val + '\uffff' } } }
          );
        }
        if (should.length) conditions.push({ $and: should });
        break;
      }
      case "exists": {
        const targetEsFields = config.esFields || [config.esField];
        const should = targetEsFields.map(esField => ({
          [toMongoPath(esField)]: { $exists: false }
        }));
        conditions.push({ $and: should });
        break;
      }
    }
  });

  // ── foundedYear ─────────────────────────────────────────────────────────
  if (filters.foundedYear && typeof filters.foundedYear === "object") {
    const { minYear, maxYear } = filters.foundedYear;
    const cond = {};
    if (minYear) cond.$gte = parseInt(minYear, 10);
    if (maxYear) cond.$lte = parseInt(maxYear, 10);
    if (Object.keys(cond).length) {
      conditions.push({ [toMongoPath("organization_founded_year")]: cond });
    }
  }

  // ── listContactIds ──────────────────────────────────────────────────────
  if (listContactIds.length > 0) {
    conditions.push({ _id: { $in: listContactIds } });
  }

  // ── viewType ────────────────────────────────────────────────────────────
  if (viewType === "saved") {
    conditions.push({ _id: { $in: savedContactIds } });
  }
  if (viewType === "new") {
    conditions.push({ _id: { $nin: savedContactIds } });
  }

  return conditions.length > 0 ? { $and: conditions } : {};
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ── Index hint helper ──────────────────────────────────────────────────────
// Returns a MongoDB hint object for the first safe-to-hint indexed field in
// the query, or null if none exists.
//
// A "safe" field is one where a single filter value matches at most ~100k
// documents — few enough that the in-memory _id sort stays under 100MB.
// High-density filters (country, state, title) and multi-field $or queries
// (name, city/state location) are excluded — they are faster with the
// _id-index-scan path.
function getFilterIndex(mongoQuery) {
  if (!mongoQuery || Object.keys(mongoQuery).length === 0) 
    return null;

  // $or check — hinting breaks $or semantics (single-field or multi-field)
  const hasOr = (() => {
    const scan = (v) => {
      if (!v || typeof v !== 'object') return false;
      if (Array.isArray(v)) return v.some(scan);
      for (const k of Object.keys(v)) {
        if (k === '$or' && Array.isArray(v[k]) && v[k].length > 1) return true;
        if (scan(v[k])) return true;
      }
      return false;
    };
    return scan(mongoQuery);
  })();
  if (hasOr) return null;

  // _id: $in check — _id index is more selective than any other hint
  const hasIdIn = (() => {
    const scan = (v) => {
      if (!v || typeof v !== 'object') return false;
      if (Array.isArray(v)) return v.some(scan);
      for (const k of Object.keys(v)) {
        if (k === '_id' && v[k] && v[k].$in) return true;
        if (scan(v[k])) return true;
      }
      return false;
    };
    return scan(mongoQuery);
  })();
  if (hasIdIn) return null;

  // Non-selective operator check
  const hasNonSelective = (() => {
    const scan = (v) => {
      if (!v || typeof v !== 'object') return false;
      if (Array.isArray(v)) return v.some(scan);
      for (const k of Object.keys(v)) {
        if (k === '$exists' || k === '$ne' || 
            k === '$nin' || k === '$not') return true;
        if (scan(v[k])) return true;
      }
      return false;
    };
    return scan(mongoQuery);
  })();
  if (hasNonSelective) return null;

  // Collect all _source.* fields in the query
  const fields = new Set();
  const extract = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) { obj.forEach(extract); return; }
    for (const key of Object.keys(obj)) {
      if (key.startsWith('_source.')) fields.add(key);
      else if (['$and','$or','$nor'].includes(key)) 
        extract(obj[key]);
    }
  };
  extract(mongoQuery.$and || mongoQuery);
  if (fields.size === 0) return null;

  const has = (f) => fields.has(f);
  const C  = '_source.person_location_country';
  const S  = '_source.person_seniority';
  const E  = '_source.person_email_status_cd';
  const I  = '_source.organization_industries';
  const CI = '_source.person_location_city';
  const ST = '_source.person_location_state';
  const T  = '_source.person_title';

  // ── Compound indexes (most specific first) ──────────────────────
  
  // 3-field: country+seniority+email_status
  if (has(C) && has(S) && has(E) && fields.size === 3) {
    return {
      '_source.person_location_country': 1,
      '_source.person_seniority': 1,
      '_source.person_email_status_cd': 1
    };
  }

  // 2-field: industry+country
  if (has(I) && has(C) && fields.size === 2) {
    return {
      '_source.organization_industries': 1,
      '_source.person_location_country': 1
    };
  }

  // 3-field: city+state+country
  if (has(CI) && has(ST) && has(C) && fields.size === 3) {
    return {
      '_source.person_location_city': 1,
      '_source.person_location_state': 1,
      '_source.person_location_country': 1
    };
  }

  // city+state — use city+state+country as prefix
  if (has(CI) && has(ST) && fields.size === 2) {
    return {
      '_source.person_location_city': 1,
      '_source.person_location_state': 1,
      '_source.person_location_country': 1
    };
  }

  // 2-field: country+city (without state — common geo combo)
  if (has(C) && has(CI) && fields.size === 2) {
    return {
      '_source.person_location_country': 1,
      '_source.person_location_city': 1
    };
  }

  // 2-field: country+title (common multi-filter combo from errors)
  if (has(C) && has(T) && fields.size === 2) {
    return {
      '_source.person_location_country': 1,
      '_source.person_title': 1
    };
  }

  // ── Multi-field fallback (no compound match) ──────────────────────
  // Pick the most selective single field from available query fields.
  // With 2+ filters, even a moderately selective index + in-document
  // filtering of remaining conditions is faster than index intersection
  // or a collection scan. Ordered by selectivity (most selective first).
  if (fields.size > 1) {
    const bySelectivity = [
      '_source.person_location_postal_code',
      '_source.person_location_city',
      '_source.organization_domain',
      '_source.person_email',
      '_source.organization_name',
      '_source.person_email_domain',
      '_source.organization_num_current_employees',
      '_source.organization_industries',
      '_source.organization_keywords',
      '_source.organization_founded_year',
      '_source.organization_current_technologies',
      '_source.person_title',
      '_source.person_seniority',
      '_source.person_location_country',
      '_source.person_email_status_cd',
    ];
    for (const field of bySelectivity) {
      if (has(field)) return { [field]: 1 };
    }
  }

  // ── Single-field safe indexes ───────────────────────────────────
  // Only fields selective enough that hinting beats _id scan.
  // High-density fields (country, state, seniority, email_status)
  // excluded from single-field hints — too many matches per value.
  const safeFields = [
    '_source.organization_industries',
    '_source.person_location_postal_code',
    '_source.person_location_city',
    '_source.organization_name',
    '_source.person_email',
    '_source.person_email_domain',
    '_source.person_title',
    '_source.organization_num_current_employees',
    '_source.organization_current_technologies',
    '_source.organization_keywords',
    '_source.organization_founded_year',
    '_source.organization_domain',
    '_source.person_location_country',
    '_source.person_email_status_cd',
  ];

  for (const field of safeFields) {
    if (has(field)) return { [field]: 1 };
  }

  return null;
}

// ── Company index hint helper ─────────────────────────────────────────────────
// Mirrors getFilterIndex() but for companies_cache (bare field names, no _source.
// prefix). Returns a MongoDB hint object for the best available index, or null.
//
// Single-field indexes are hinted when their corresponding filter is active.
function getCompanyFilterIndex(mongoQuery) {
  if (!mongoQuery || Object.keys(mongoQuery).length === 0)
    return { _id: 1 };

  const hasNonSelective = (() => {
    const scan = (v) => {
      if (!v || typeof v !== 'object') return false;
      if (Array.isArray(v)) return v.some(scan);
      for (const k of Object.keys(v)) {
        if (k === '$exists' || k === '$ne' || k === '$not') return true;
        if (scan(v[k])) return true;
      }
      return false;
    };
    return scan(mongoQuery);
  })();
  if (hasNonSelective) return null;

  const fields = new Set();
  const extract = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) { obj.forEach(extract); return; }
    for (const key of Object.keys(obj)) {
      if (['$and','$or','$nor'].includes(key)) {
        extract(obj[key]);
      } else if (!key.startsWith('$')) {
        fields.add(key);
      }
    }
  };
  extract(mongoQuery.$and || mongoQuery);
  if (fields.size === 0) return null;

  const has = (f) => fields.has(f);
  const Q = 'quality_score';

  // Compound: quality_score + exactly one filter field
  if (has(Q) && has('organization_hq_location_country') && fields.size === 2)
    return { quality_score: -1, organization_hq_location_country: 1 };
  if (has(Q) && has('organization_industries') && fields.size === 2)
    return { quality_score: -1, organization_industries: 1 };
  if (has(Q) && has('organization_num_current_employees') && fields.size === 2)
    return { quality_score: -1, organization_num_current_employees: 1 };
  if (has(Q) && has('organization_hq_location_city') && fields.size === 2)
    return { quality_score: -1, organization_hq_location_city: 1 };
  if (has(Q) && has('organization_hq_location_state') && fields.size === 2)
    return { quality_score: -1, organization_hq_location_state: 1 };
  if (has(Q) && has('organization_hq_location_postal_code') && fields.size === 2)
    return { quality_score: -1, organization_hq_location_postal_code: 1 };
  if (has(Q) && has('organization_relevant_keywords') && fields.size === 2)
    return { quality_score: -1, organization_relevant_keywords: 1 };

  // Multi-field guard — if multiple fields and no compound covers all,
  // let the planner use index intersection instead of forcing a partial index
  if (fields.size > 1) return null;

  // quality_score alone → use existing compound with _contactCount
  if (has(Q))
    return { quality_score: -1, _contactCount: -1 };

  // Selective single-field indexes that exist on companies_cache
  const safeFields = [
    'organization_hq_location_state',
    'organization_hq_location_postal_code',
    'organization_relevant_keywords',
    'organization_hq_location_country',
    'sanitized_organization_name_unanalyzed',
    'normalized_name',
    'organization_name',
    'organization_domain',
    'organization_industries',
    'organization_num_current_employees',
    'organization_hq_location_city',
  ];

  for (const field of safeFields) {
    if (has(field)) return { [field]: 1 };
  }

  return null;
}


// --------------------------------------------------------------------------

// ─── Timing Decorator ────────────────────────────────────────────────────────
// Wraps an async fn and records wall-clock ms elapsed under a label.
const timed = async (label, fn, timings) => {
  const t0 = performance.now();
  const result = await fn();
  timings[label] = `${(performance.now() - t0).toFixed(2)}ms`;
  return result;
};

// ── Company Data Enrichment (shared by batch and non-batch paths) ────────────
// Looks up matching companies_cache docs and injects missing
// organization_hq_location_postal_code / organization_num_current_employees
// into each contact's _source.
//
// Match order:
//   1. sanitized_organization_name_unanalyzed (exact)
//   2. organization_name / companyName (raw name, exact)
//   3. normalized_name (after suffix stripping & cleanup)
//   4. organization_domain (normalized consistently)
const LEGAL_SUFFIXES_ENRICH = [
  /\s*,?\s*inc\.?\s*$/i, /\s*,?\s*llc\.?\s*$/i, /\s*,?\s*ltd\.?\s*$/i,
  /\s*,?\s*limited\s*$/i, /\s*,?\s*corp\.?\s*$/i, /\s*,?\s*corporation\s*$/i,
  /\s*,?\s*co\.?\s*$/i, /\s*,?\s*company\s*$/i, /\s*,?\s*plc\.?\s*$/i,
  /\s*,?\s*gmbh\s*$/i, /\s*,?\s*lp\.?\s*$/i, /\s*,?\s*llp\.?\s*$/i,
  /\s*,?\s*llc\s*$/i, /\s*,?\s*inc\s*$/i, /\s*,?\s*ltd\s*$/i,
  /\s*,?\s*corp\s*$/i, /\s*,?\s*co\s*$/i,
];
function normalizeCompanyNameForEnrich(name) {
  if (!name || typeof name !== 'string') return null;
  let s = name.trim();
  if (s === '' || s.toLowerCase() === '[missing]') return null;
  s = s.toLowerCase();
  for (const re of LEGAL_SUFFIXES_ENRICH) s = s.replace(re, '');
  s = s.replace(/[.,;:'"()]/g, '').replace(/&/g, 'and').replace(/\s+/g, ' ').trim();
  return s.length > 0 ? s : null;
}
const normalizeDomain = (d) => {
  return String(d).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
};
async function enrichContactsWithCompanyData(contacts) {
  const mongoose = require("mongoose");
  const cacheColl = mongoose.connection.db.collection("companies_cache");

  // ── Phase 1: Promote admin-import fields to organization_* equivalents ──
  for (const c of contacts) {
    const src = c._source;
    if (!src) continue;
    if (src.organization_hq_location_postal_code == null && src.zipPostal) {
      src.organization_hq_location_postal_code = src.zipPostal;
    }
    if (src.organization_num_current_employees == null && src.employees != null) {
      src.organization_num_current_employees = src.employees;
    }
  }

  // ── Collect actual field values from contacts ──
  const sanitizedNames = [];
  const rawNames = [];
  const domains = [];
  for (const c of contacts) {
    const src = c._source;
    if (!src) continue;
    if (src.sanitized_organization_name_unanalyzed) {
      sanitizedNames.push(src.sanitized_organization_name_unanalyzed);
    }
    const rawName = src.organization_name || src.companyName;
    if (rawName) rawNames.push(rawName);
    if (src.organization_domain) {
      domains.push(normalizeDomain(src.organization_domain));
    }
  }

  if (sanitizedNames.length === 0 && rawNames.length === 0 && domains.length === 0) return true;

  // ── Query companies_cache by actual fields ──
  const orConditions = [];
  if (sanitizedNames.length > 0) {
    orConditions.push({ sanitized_organization_name_unanalyzed: { $in: [...new Set(sanitizedNames)] } });
  }
  if (rawNames.length > 0) {
    orConditions.push({ organization_name: { $in: [...new Set(rawNames)] } });
    const normalizedSet = new Set();
    for (const n of rawNames) {
      const norm = normalizeCompanyNameForEnrich(n);
      if (norm) normalizedSet.add(norm);
    }
    if (normalizedSet.size > 0) {
      orConditions.push({ normalized_name: { $in: [...normalizedSet] } });
    }
  }
  if (domains.length > 0) {
    orConditions.push({ organization_domain: { $in: [...new Set(domains)] } });
  }

  const companies = await cacheColl
    .find({ $or: orConditions })
    .project({
      organization_hq_location_postal_code: 1,
      organization_num_current_employees: 1,
      sanitized_organization_name_unanalyzed: 1,
      normalized_name: 1,
      organization_name: 1,
      organization_domain: 1,
    })
    .toArray();

  // ── Build lookup maps ──
  const sanitizedNameMap = new Map();
  const rawNameMap = new Map();
  const normalizedNameMap = new Map();
  const domainMap = new Map();
  for (const company of companies) {
    if (company.sanitized_organization_name_unanalyzed) {
      sanitizedNameMap.set(company.sanitized_organization_name_unanalyzed, company);
    }
    if (company.organization_name) {
      rawNameMap.set(company.organization_name, company);
    }
    if (company.normalized_name) {
      normalizedNameMap.set(company.normalized_name, company);
    }
    if (company.organization_domain) {
      domainMap.set(normalizeDomain(company.organization_domain), company);
    }
  }

  // ── Phase 2: Fill missing fields from companies_cache ──
  let matchedCount = 0;
  let postalFilled = 0;
  for (const c of contacts) {
    const src = c._source;
    if (!src) continue;
    let company = null;

    // 1. Try sanitized organization name (exact)
    if (src.sanitized_organization_name_unanalyzed) {
      company = sanitizedNameMap.get(src.sanitized_organization_name_unanalyzed);
    }

    // 2. Try raw organization_name
    if (!company) {
      const rawName = src.organization_name || src.companyName;
      if (rawName) company = rawNameMap.get(rawName);
    }

    // 3. Try normalized_name (after suffix stripping)
    if (!company) {
      const rawName = src.organization_name || src.companyName;
      if (rawName) {
        const norm = normalizeCompanyNameForEnrich(rawName);
        if (norm) company = normalizedNameMap.get(norm);
      }
    }

    // 4. Try domain (normalized consistently)
    if (!company && src.organization_domain) {
      company = domainMap.get(normalizeDomain(src.organization_domain));
    }

    if (!company) continue;
    matchedCount++;
    if (src.organization_num_current_employees == null && company.organization_num_current_employees != null) {
      src.organization_num_current_employees = company.organization_num_current_employees;
    }
    if (src.organization_hq_location_postal_code == null && company.organization_hq_location_postal_code != null) {
      src.organization_hq_location_postal_code = company.organization_hq_location_postal_code;
      postalFilled++;
    }
  }

  return true;
}

const executeSearch = async ({ userId, filters = {}, excludedFilters = {}, debugMode = false, forceRefresh = false }) => {
  // ── Batch mode (cursor-based) ──────────────────────────────────────────────
  if (filters.batchMode === true) {
    // ── Batch cache check (first page only, no cursor) ─────────────────────
    if (!debugMode && !forceRefresh && !filters.cursor) {
      const batchCacheKey = generateCacheKey(userId, filters, excludedFilters);
      const cached = await redisClient.get(batchCacheKey).catch(() => null);
      if (cached) {
        console.log('[BATCH] Cache HIT');
        return JSON.parse(cached);
      }
    }

    // Resolve saved contact IDs (needed for viewType filtering)
    let batchSavedContactIds;
    const batchSavedIdsCacheKey = `savedIds:${userId}`;
    const batchCachedSavedIds = await redisClient.get(batchSavedIdsCacheKey).catch(() => null);
    if (batchCachedSavedIds) {
      batchSavedContactIds = JSON.parse(batchCachedSavedIds);
    } else {
      const [savedItemDocs, savedContactsDocs] = await Promise.all([
        SavedItem.find({ userId }).select("contactId").lean(),
        SavedContacts.find({ userId }).select("contactId").lean(),
      ]);
      batchSavedContactIds = Array.from(
        new Set([
          ...savedItemDocs.map((item) => String(item.contactId)),
          ...savedContactsDocs.map((item) => String(item.contactId)),
        ]),
      );
      redisClient.set(batchSavedIdsCacheKey, JSON.stringify(batchSavedContactIds), { EX: 300 }).catch(() => {});
    }
    const batchSavedContactIdSet = new Set(batchSavedContactIds);

    // Resolve list contact IDs if list filter is present
    let batchListContactIds = [];
    if (filters.list && Array.isArray(filters.list) && filters.list.length > 0) {
      const List = require("../models/List");
      const lists = await List.find({ userId, name: { $in: filters.list } }).select("_id").lean();
      const listIds = lists.map(l => l._id);
      if (listIds.length > 0) {
        const savedContacts = await SavedContacts.find({ userId, listIds: { $in: listIds } }).select("contactId").lean();
        batchListContactIds = savedContacts.map(sc => sc.contactId);
      }
    }

    const batchViewType = (filters.viewType || "total").toLowerCase();
    const mongoQuery = buildMongoQuery(filters, batchViewType, batchSavedContactIds, batchListContactIds, excludedFilters);
    if (filters.cursor) {
      mongoQuery._id = { $gt: filters.cursor };
    }

    const batchStart = Date.now();
    const batchHint = getFilterIndex(mongoQuery);

    const batchLimit = Math.min(filters.limit || 25, 500);

    // Stage 1: fetch _id using best index hint (avoids multiplanner timeout)
    //   No .sort() needed — for field-index hints, entries are stored as (field, _id);
    //   for an equality match, all results come back in _id order naturally.
    //   Removing .sort() eliminates the in-memory sort of ALL matching docs (38s fix)
    //   AND lets the field index walk exactly 25 entries directly (deep-page fix).
    //   When no hint is available (multi-field query), omitting hint lets the
    //   planner use index intersection instead of forcing an _id scan.
    let idDocs;
    try {
      let qb = contacts_v5.find(mongoQuery, { _id: 1 })
        .maxTimeMS(5000)
        .limit(batchLimit)
        .batchSize(batchLimit)
        .lean();
      if (batchHint) qb = qb.hint(batchHint);
      idDocs = await qb;
    } catch (err) {
      console.log('[BATCH] Stage 1 failed, retrying without hint:', err.message);
      try {
        idDocs = await contacts_v5.find(mongoQuery, { _id: 1 })
          .maxTimeMS(60000)
          .limit(batchLimit)
          .batchSize(batchLimit)
          .lean();
      } catch (err2) {
        console.log('[BATCH] Stage 1 retry also failed:', err2.message);
        idDocs = [];
      }
    }

    // Stage 2: fetch _source for exactly the 25 results
    let mongoHits = [];
    if (idDocs.length > 0) {
      const pageIds = idDocs.map(d => d._id);
      const fullDocs = await contacts_v5
        .find({ _id: { $in: pageIds } }, { _id: 1, _source: 1 })
        .lean();
      const docMap = new Map(fullDocs.map(d => [String(d._id), d]));
      mongoHits = pageIds.map(id => docMap.get(String(id))).filter(Boolean);
    }
    console.log('[BATCH] Got', mongoHits.length, 'ids in', Date.now() - batchStart, 'ms');

    const contacts = mongoHits.map(doc => ({
      _id: String(doc._id),
      _source: doc._source || {},
      is_saved: batchSavedContactIdSet.has(String(doc._id)),
    }));
    const response = {
      results: contacts,
      counts: { onPage: contacts.length },
      page: 1,
      hasMore: contacts.length === batchLimit,
      nextCursor: contacts.length > 0 ? String(contacts[contacts.length - 1]._id) : null,
    };

    // Cache first page (no cursor) for 120s
    if (!filters.cursor) {
      const batchCacheKey = generateCacheKey(userId, filters, excludedFilters);
      await redisClient.set(batchCacheKey, JSON.stringify(response), { EX: 120 }).catch(() => {});
    }

    setImmediate(async () => {
      try {
        await enrichContactsWithCompanyData(contacts);
        // Re-cache with enriched data
        if (!filters.cursor) {
          const batchCacheKey = generateCacheKey(userId, filters, excludedFilters);
          const enrichedResponse = { ...response, results: contacts };
          await redisClient.set(batchCacheKey, JSON.stringify(enrichedResponse), { EX: 120 }).catch(() => {});
        }
      } catch (e) {
        console.error('[Enrich] Background enrich failed:', e.message);
      }
    });

    // ── Background: progressive filter-narrowing cache ──────────────────────
    if (process.env.FILTER_CACHE_ENABLED === 'true' && !filters.cursor) {
      setImmediate(async () => {
        try {
          const fcs = require('./filterCacheService');
          const redis = redisClient;

          const ancestor = await fcs.findAncestorKey(userId, filters, excludedFilters);
          if (ancestor && ancestor.fullHit) return;

          // Skip expensive countDocuments if Redis is under memory pressure
          if (await fcs.isRedisHot()) return;

          const fullCount = await contacts_v5
            .countDocuments(mongoQuery, { maxTimeMS: 5000 })
            .catch(() => Infinity);
          if (fullCount > 50000 || fullCount === 0) return;

          if (!ancestor) {
            await fcs.buildLayer(userId, filters, excludedFilters, mongoQuery);
            return;
          }

          const newFilterValue = filters[ancestor.removedFilter];
          const subFilters = { [ancestor.removedFilter]: newFilterValue };
          const subQuery = buildMongoQuery(subFilters, 'total', [], [], {});

          if (await fcs.isRedisHot()) return;

          const subCount = await contacts_v5
            .countDocuments(subQuery, { maxTimeMS: 5000 })
            .catch(() => Infinity);
          if (subCount > 50000) return;

          const subIds = [];
          const cur = contacts_v5.find(subQuery, { _id: 1 }).batchSize(5000).lean().cursor();
          for await (const d of cur) subIds.push(String(d._id));

          const subHash = fcs.canonicalFilterKey(userId, { [ancestor.removedFilter]: newFilterValue }, {});
          const subKey = `idset:v1:${subHash}`;
          await redis.sAdd(subKey, subIds);
          await redis.expire(subKey, 180);

          const destHash = fcs.canonicalFilterKey(userId, filters, excludedFilters);
          const destKey = `idset:v1:${destHash}`;
          await redis.sInterStore(destKey, [ancestor.key, subKey]);
          await redis.expire(destKey, 180);
          await redis.del(subKey);
          console.log('[FilterCache] INTERSECT', ancestor.key, '∩', subKey, '→', destKey);
        } catch (e) {
          console.log('[FilterCache] Error:', e.message);
        }
      });
    }

    return response;
  }

  const t_total = performance.now();
  const timings = {};

  const limit = Math.min(filters.limit || 25, 1000);
  const page = parseInt(filters.currentPage) || parseInt(filters.page) || 1;
  const viewType = (filters.viewType || "total").toLowerCase();

  // ── Phase 0: Cache Check ──────────────────────────────────────────────────
  const cacheKey = generateCacheKey(userId, filters, excludedFilters);
  if (!debugMode && !forceRefresh) {
    const cached = await timed("cache_check", () =>
      redisClient.get(cacheKey).catch(() => null),
    timings);
    if (cached) {
      timings.cache_hit = true;
      timings.total = `${(performance.now() - t_total).toFixed(2)}ms`;
      logger.info("[Search] Cache HIT", { timings, page });
      return JSON.parse(cached);
    }
  }
  timings.cache_hit = false;

  // ── Phase 1.5: List ID Resolution ─────────────────────────────────────────
  let listContactIds = [];
  if (filters.list && Array.isArray(filters.list) && filters.list.length > 0) {
    const List = require("../models/List");
    const SavedContacts = require("../models/SavedContacts");
    
    await timed("list_id_resolution", async () => {
      const lists = await List.find({ 
        userId, 
        name: { $in: filters.list } 
      }).select("_id").lean();
      
      const listIds = lists.map(l => l._id);
      
      if (listIds.length > 0) {
        const savedContacts = await SavedContacts.find({
          userId,
          listIds: { $in: listIds }
        }).select("contactId").lean();
        
        listContactIds = savedContacts.map(sc => sc.contactId);
      }
    }, timings);
  }

  // ── Phase 2: Saved IDs Hydration (Mongo Metadata) ────────────────────────
  let savedContactIds;
  const savedIdsCacheKey = `savedIds:${userId}`;
  const cachedSavedIds = await redisClient.get(savedIdsCacheKey).catch(() => null);
  if (cachedSavedIds) {
    savedContactIds = JSON.parse(cachedSavedIds);
  } else {
    await timed("saved_meta_hydration", async () => {
      const [savedItemDocs, savedContactsDocs] = await Promise.all([
        SavedItem.find({ userId }).select("contactId").lean(),
        SavedContacts.find({ userId }).select("contactId").lean(),
      ]);
      savedContactIds = Array.from(
        new Set([
          ...savedItemDocs.map((item) => String(item.contactId)),
          ...savedContactsDocs.map((item) => String(item.contactId)),
        ]),
      );
    }, timings);
    redisClient.set(savedIdsCacheKey, JSON.stringify(savedContactIds), { EX: 300 }).catch(() => {});
  }

  const savedContactIdSet = new Set(savedContactIds);

  // ── Strip non-filter keys and build MongoDB query ──────────────────────
  const searchFilterKeys = Object.keys(fieldConfig);
  const cleanFilters = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (searchFilterKeys.includes(key) || key === 'foundedYear') cleanFilters[key] = value;
  });
  const mongoQuery = buildMongoQuery(cleanFilters, viewType, savedContactIds, listContactIds, excludedFilters);



  let mongoHits;
  await timed("mongo_search", async () => {
    const hint = getFilterIndex(mongoQuery);

    // ── Stage 1: Fetch only _id for matching, sorted documents ─────────────
    // Fetches just the _id field (lightweight) for all matching docs, then
    // applies sort/skip/limit. This keeps data transfer minimal compared to
    // pulling _source for every matched document that gets skipped.
    const execStage1 = (q, hintVal) => {

          let qb = contacts_v5
            .find(q, { _id: 1 })
            .sort(hintVal || { _id: 1 })
            .batchSize(limit)
            .maxTimeMS(30000);
          if (filters.cursor) {
            qb = qb.find({ ...q, _id: { $gt: filters.cursor } });
          } else {
            qb = qb.skip((page - 1) * limit);
          }
          qb = qb.limit(limit);
          if (hintVal) qb = qb.hint(hintVal);
          return qb.lean();
    };

    let s1Start = Date.now();
    let idDocs;
    try {
      idDocs = await execStage1(mongoQuery, hint);
    } catch (err) {
      console.log("[SEARCH] Stage 1 failed, retrying without hint:", err.message);
      try {
        idDocs = await execStage1(mongoQuery, null);
      } catch (err2) {
        console.log("[SEARCH] Stage 1 retry also failed, returning empty:", err2.message);
        idDocs = [];
      }
    }
    console.log('[STAGE1] Got', idDocs.length, 'ids in', Date.now() - s1Start, 'ms');
    if (idDocs.length === 0) {
      mongoHits = [];
    } else {
      // ── Stage 2: Fetch full _source for only the page's _id values ──────
      const pageIds = idDocs.map(d => d._id);

      const fullDocs = await contacts_v5
        .find({ _id: { $in: pageIds } }, { _id: 1, _source: 1 })
        .lean();

      // Reconstruct in the correct order (preserve Stage 1 sort order)
      const docMap = new Map(fullDocs.map(d => [String(d._id), d]));
      mongoHits = pageIds.map(id => docMap.get(String(id))).filter(Boolean);
    }
  }, timings);



  // ── In-memory is_saved tagging ─────────────────────────────────────────────
  const contacts = mongoHits.map((doc) => ({
    _id: String(doc._id),
    _source: doc._source || {},
    is_saved: savedContactIdSet.has(String(doc._id)),
  }));

  timings.total = `${(performance.now() - t_total).toFixed(2)}ms`;
  logger.info("[Search] Execution complete", { timings, page, onPage: contacts.length });

  const nextCursor = mongoHits.length === limit
    ? String(mongoHits[mongoHits.length - 1]._id)
    : null;

  const finalResponse = {
    results: contacts,
    counts: { onPage: contacts.length },
    page,
    nextCursor,
    hasMore: mongoHits.length === limit,
  };

  if (debugMode) {
    finalResponse.debug = {
      timings,
      mongoQuery,
      mongoIds: mongoHits.slice(0, 10).map(d => String(d._id)),
    };
  }

  await redisClient.set(
    cacheKey,
    JSON.stringify(finalResponse),
    { EX: 120 }
  ).catch(() => {});

  // Enrich in background — does not block response
  setImmediate(async () => {
    try {
      await enrichContactsWithCompanyData(contacts);

      // Update cache with enriched data
      const enrichedResponse = { ...finalResponse, results: contacts };
      await redisClient.set(cacheKey, JSON.stringify(enrichedResponse), { EX: 120 }).catch(() => {});
    } catch (e) {
      console.error('[Enrich] Failed:', e.message);
    }

    // ── Fallback: Direct companies_cache zip lookup for unmatched contacts ──
    try {
      const contactsMissingZip = contacts.filter(c => {
        const src = c._source;
        return src && !src.organization_hq_location_postal_code && (src.companyName || src.organization_name);
      });
      if (contactsMissingZip.length > 0) {
        const companyNames = [...new Set(contactsMissingZip.map(c => c._source.companyName || c._source.organization_name).filter(Boolean))];
        if (companyNames.length > 0) {
          const cacheColl = mongoose.connection.db.collection("companies_cache");
          const zipCacheEntries = await cacheColl.find({
            $or: [
              { organization_name: { $in: companyNames } },
              { normalized_name: { $in: companyNames.map(n => normalizeCompanyNameForEnrich(n)).filter(Boolean) } },
            ]
          }).project({
            organization_hq_location_postal_code: 1,
            organization_name: 1,
            normalized_name: 1,
          }).toArray();

          const zipByOrgName = new Map();
          const zipByNormName = new Map();
          for (const entry of zipCacheEntries) {
            if (entry.organization_name) zipByOrgName.set(entry.organization_name, entry.organization_hq_location_postal_code);
            if (entry.normalized_name) zipByNormName.set(entry.normalized_name, entry.organization_hq_location_postal_code);
          }

          let fallbackFilled = 0;
          for (const c of contactsMissingZip) {
            const src = c._source;
            const name = src.companyName || src.organization_name;
            if (!name) continue;
            let zip = zipByOrgName.get(name);
            if (!zip) {
              const norm = normalizeCompanyNameForEnrich(name);
              if (norm) zip = zipByNormName.get(norm);
            }
            if (zip) {
              src.organization_hq_location_postal_code = zip;
              fallbackFilled++;
            }
          }

        }
      }
    } catch (e) {
      console.error('[ZipFallback] Failed:', e.message);
    }
  });

  return finalResponse;
};


// ── Search Count (separate endpoint, cached) ────────────────────────────────

const executeSearchCount = async ({ userId, filters = {}, excludedFilters = {} }) => {
  const countCacheKey = 'count:' + generateCacheKey(userId, filters, excludedFilters);
  const cached = await redisClient.get(countCacheKey).catch(() => null);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      return { total: parsed.total, saved: parsed.saved, new: parsed.new, fromCache: true };
    } catch {
      return { total: parseInt(cached), saved: 0, new: 0, fromCache: true };
    }
  }

  const searchFilterKeys = Object.keys(fieldConfig);
  const cleanFilters = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (searchFilterKeys.includes(key) || key === 'foundedYear') cleanFilters[key] = value;
  });

  const hasActiveFilters = Object.values(cleanFilters).some(v => {
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object' && v !== null) return Object.values(v).some(x => x != null && x !== '');
    return v != null && v !== '';
  }) || Object.values(excludedFilters).some(v =>
    Array.isArray(v) ? v.length > 0 : v != null && v !== ''
  );

  // ── Resolve list contact IDs (use original filters.key, not cleanFilters) ─
  let listContactIds = [];
  if (filters.list && Array.isArray(filters.list) && filters.list.length > 0) {
    const List = require("../models/List");
    const SavedContactsModel = require("../models/SavedContacts");
    const lists = await List.find({ userId, name: { $in: filters.list } }).select("_id").lean();
    const listIds = lists.map(l => l._id);
    if (listIds.length > 0) {
      const savedContacts = await SavedContactsModel.find({ userId, listIds: { $in: listIds } }).select("contactId").lean();
      listContactIds = savedContacts.map(sc => sc.contactId);
    }
  }

  // ── Resolve saved contact IDs (needed for all three counts) ────────────
  let savedContactIds;
  let totalSavedDocs = 0;
  const savedIdsCacheKey = `savedIds:${userId}`;
  const savedCountCacheKey = `savedCount:${userId}`;
  const [cachedSavedIds, cachedSavedCount] = await Promise.all([
    redisClient.get(savedIdsCacheKey).catch(() => null),
    redisClient.get(savedCountCacheKey).catch(() => null),
  ]);
  if (cachedSavedIds) {
    savedContactIds = JSON.parse(cachedSavedIds);
    totalSavedDocs = cachedSavedCount ? parseInt(cachedSavedCount, 10) : 0;
  } else {
    const [savedItemDocs, savedContactsDocs] = await Promise.all([
      SavedItem.find({ userId }).select("contactId").lean(),
      SavedContacts.find({ userId }).select("contactId").lean(),
    ]);
    // Total documents in savedcontacts (allows duplicates)
    totalSavedDocs = savedContactsDocs.length;
    savedContactIds = Array.from(new Set([
      ...savedItemDocs.map(item => String(item.contactId)),
      ...savedContactsDocs.map(item => String(item.contactId)),
    ]));
    redisClient.set(savedIdsCacheKey, JSON.stringify(savedContactIds), { EX: 300 }).catch(() => {});
    redisClient.set(savedCountCacheKey, String(totalSavedDocs), { EX: 300 }).catch(() => {});
  }

  // ── No-filter case: estimatedDocumentCount (instant) ────────────────────
  const hasListFilter = filters.list && Array.isArray(filters.list) && filters.list.length > 0;

  if (!hasActiveFilters && !hasListFilter) {
    const total = await getTotalCount();
    const savedCount = totalSavedDocs > 0 ? totalSavedDocs : await SavedContacts.countDocuments({ userId });

    return { total, saved: savedCount, new: total - savedCount, fromCache: true };
  }

  // ── Build queries for total and saved counts ──────────────────────────
  // newCount is derived as total - saved (avoids expensive $nin query)
  const totalQuery = buildMongoQuery(cleanFilters, "total", savedContactIds, listContactIds, excludedFilters);
  const savedQuery = buildMongoQuery(cleanFilters, "saved", savedContactIds, listContactIds, excludedFilters);

  // Count with hint and timeout — if it times out, return null
  const pendingKey = `count:pending:${countCacheKey}`;
  const isPending = await redisClient.get(pendingKey).catch(() => null);
  if (isPending) {
    // Another request already timed out and started a background count.
    // Return null immediately; the client will retry and eventually
    // pick up the cached result once the background job finishes.
    return { total: null, saved: null, new: null, fromCache: false };
  }

  const COUNT_TIMEOUT_MS = 10000;
  const mkCountOpts = (q) => {
    const opts = { maxTimeMS: COUNT_TIMEOUT_MS };
    const hint = getFilterIndex(q);
    if (hint) {
      opts.hint = hint;
    }
    return opts;
  };
  const tCountStart = Date.now();
  const countTotal = contacts_v5.countDocuments(totalQuery, mkCountOpts(totalQuery)).catch(err => {
    console.error("[SEARCH] COUNT total query failed:", err.message);
    return null;
  });
  const countSaved = contacts_v5.countDocuments(savedQuery, mkCountOpts(savedQuery)).catch(err => {
    console.error("[SEARCH] COUNT saved query failed:", err.message);
    return null;
  });

  const [total, saved] = await Promise.all([countTotal, countSaved]);
  const countDuration = Date.now() - tCountStart;

  // ── Background: re-run count if it timed out, cache result ──────────
  // Populates the same `countCacheKey` so subsequent requests hit Redis.
  if (total === null || saved === null) {
    // Set a pending flag so concurrent retries skip the DB query.
    // TTL of 120s is a safety net: if the background job fails or throws
    // before reaching the del(pendingKey) call below, the flag auto-expires
    // and the next request after 120s will retry fresh.
    await redisClient.set(pendingKey, '1', { EX: 120 }).catch(() => {});
    setImmediate(async () => {
      try {
        const bgTotal = await contacts_v5.countDocuments(totalQuery);
        const bgSaved = await contacts_v5.countDocuments(savedQuery);
        const bgNew = bgSaved !== null ? Math.max(0, bgTotal - bgSaved) : null;
        if (bgTotal !== null && bgSaved !== null) {
          await redisClient.set(
            countCacheKey,
            JSON.stringify({ total: bgTotal, saved: bgSaved, new: bgNew }),
            { EX: 600 },
          );
          await redisClient.del(pendingKey).catch(() => {});
        }
      } catch (e) {
        // silent — pendingKey will auto-expire after 120s
      }
    });
  }

  // Derive new count from total - saved
  const resolvedSaved = saved ?? 0;
  let newCount = total !== null ? Math.max(0, total - resolvedSaved) : null;

  console.log("[SEARCH] COUNT", { total, saved, new: newCount, duration: countDuration + "ms", hintUsed: getFilterIndex(totalQuery) ? Object.keys(getFilterIndex(totalQuery)) : "{ _id: 1 }" });
  const result = { total, saved, new: newCount, fromCache: false };
  if (total !== null && saved !== null) {
    await redisClient.set(countCacheKey, JSON.stringify({ total, saved, new: newCount }), { EX: 600 }).catch(() => {});
  } else if (total !== null) {
    await redisClient.set(countCacheKey, JSON.stringify({ total, saved: 0, new: total }), { EX: 600 }).catch(() => {});
  }

  return result;
};


// ── Company Search (unique companies via ES composite aggregation) ─────────
//
// NOTE: Ideal dedup fields (when companies index is available):
//   1. organization_id          ← most reliable, use first
//   2. organization_domain      ← second priority
//   3. sanitized_organization_name_unanalyzed  ← last resort
// These fields are NOT yet in contacts_search. Using organization_name.keyword
// + company_name.keyword as fallbacks until the companies index is created.
//
// ╔════════════════════════════════════════════════════════════════════════╗
// ║  OLD APPROACH (companies index) — kept for reference:                 ║
// ║                                                                       ║
// ║  const result = await esClient.search({                               ║
// ║    index: "companies",                                                ║
// ║    body: { ... }                                                      ║
// ║  });                                                                  ║
// ║                                                                       ║
// ╚════════════════════════════════════════════════════════════════════════╝
//
const executeCompanySearch = async ({ userId, filters = {}, excludedFilters = {}, debugMode = false, forceRefresh = false }) => {
  const t_total = performance.now();
  const timings = {};

  const limit = Math.min(filters.limit || 25, 10000);
  const page = parseInt(filters.currentPage) || parseInt(filters.page) || 1;
  const skip = (page - 1) * limit;

  // ── Phase 0: Cache Check ──────────────────────────────────────────────
  const cacheKey = "company:" + generateCacheKey(userId, filters, excludedFilters);
  if (!debugMode && !forceRefresh) {
    const cached = await redisClient.get(cacheKey).catch(() => null);
    if (cached) {
      timings.cache_hit = true;
      timings.total = `${(performance.now() - t_total).toFixed(2)}ms`;
      return JSON.parse(cached);
    }
  }
  timings.cache_hit = false;

  // ── Saved IDs Hydration ──────────────────────────────────────────────
  let savedContactIds = [];
  const savedIdsCacheKey = `savedIds:${userId}`;
  const cachedSavedIds = await redisClient.get(savedIdsCacheKey).catch(() => null);
  if (cachedSavedIds) {
    savedContactIds = JSON.parse(cachedSavedIds);
  } else {
    const [savedItemDocs, savedContactsDocs] = await Promise.all([
      SavedItem.find({ userId }).select("contactId").lean(),
      SavedContacts.find({ userId }).select("contactId").lean(),
    ]);
    savedContactIds = Array.from(
      new Set([
        ...savedItemDocs.map((item) => String(item.contactId)),
        ...savedContactsDocs.map((item) => String(item.contactId)),
      ]),
    );
    redisClient.set(savedIdsCacheKey, JSON.stringify(savedContactIds), { EX: 300 }).catch(() => {});
  }
  const savedContactIdSet = new Set(savedContactIds);

  // ── Build MongoDB query from filters ──────────────────────────────────
  const conditions = [];

  // Default quality filter: Good+ (score >= 60)
  const qualityThreshold = parseInt(filters.quality, 10);
  if (!isNaN(qualityThreshold)) {
    conditions.push({ quality_score: { $gte: qualityThreshold } });
  } else if (filters.quality !== 'all') {
    conditions.push({
      $or: [
        { quality_score: { $gte: 60 } },
        { quality_score: { $exists: false } },
        { organization_domain: { $nin: [null, ''] } }
      ]
    });
  }

  // organizationName / company → normalized_name + sanitized_organization_name_unanalyzed (prefix range)
  const orgNameValues = filters.organizationName || filters.company || [];
  const orgNameArr = Array.isArray(orgNameValues) ? orgNameValues : [orgNameValues];
  const validOrgNames = orgNameArr.filter(v => v !== undefined && v !== null && String(v).trim() !== "");
  if (validOrgNames.length > 0) {
    conditions.push({
      $or: validOrgNames.map(v => {
        const prefix = v.toLowerCase();
        return {
          $or: [
            { normalized_name: { $gte: prefix, $lt: prefix + '\uffff' } },
            { sanitized_organization_name_unanalyzed: { $gte: prefix, $lt: prefix + '\uffff' } },
          ]
        };
      })
    });
  }

  // organizationDomain → organization_domain (prefix range)
  const domainValues = filters.organizationDomain || [];
  const domainArr = Array.isArray(domainValues) ? domainValues : [domainValues];
  const validDomains = domainArr.filter(v => v !== undefined && v !== null && String(v).trim() !== "");
  if (validDomains.length > 0) {
    conditions.push({
      $or: validDomains.map(v => ({
        organization_domain: { $gte: v, $lt: v + '\uffff' }
      }))
    });
  }

  // country → $in on organization_hq_location_country
  const countryValues = filters.country || [];
  const countryArr = Array.isArray(countryValues) ? countryValues : [countryValues];
  const validCountries = countryArr.filter(v => v !== undefined && v !== null && String(v).trim() !== "");
  if (validCountries.length > 0) {
    conditions.push({ organization_hq_location_country: { $in: validCountries } });
  }

  // cityState / location → prefix range OR on city and state
  const locationValues = filters.cityState || filters.location || [];
  const locationArr = Array.isArray(locationValues) ? locationValues : [locationValues];
  const validLocations = locationArr.filter(v => v !== undefined && v !== null && String(v).trim() !== "");
  if (validLocations.length > 0) {
    const should = [];
    for (const val of validLocations) {
      should.push(
        { organization_hq_location_city: { $gte: val, $lt: val + '\uffff' } },
        { organization_hq_location_state: { $gte: val, $lt: val + '\uffff' } },
      );
    }
    conditions.push({ $or: should });
  }

  // zip → prefix range on organization_hq_location_postal_code
  const zipValues = filters.zip || [];
  const zipArr = Array.isArray(zipValues) ? zipValues : [zipValues];
  const validZips = zipArr.filter(v => v !== undefined && v !== null && String(v).trim() !== "");
  if (validZips.length > 0) {
    conditions.push({
      $or: validZips.map(v => ({
        organization_hq_location_postal_code: { $gte: v, $lt: v + '\uffff' }
      }))
    });
  }

  // industry → $in on organization_industries (lowercase)
  const industryValues = filters.industry || [];
  const industryArr = Array.isArray(industryValues) ? industryValues : [industryValues];
  const validIndustries = industryArr.filter(v => v !== undefined && v !== null && String(v).trim() !== "");
  if (validIndustries.length > 0) {
    conditions.push({
      organization_industries: { $in: validIndustries.map(v => v.toLowerCase()) }
    });
  }

  // employeeRange → parse range strings ("1-10", "1000+") into $gte/$lte
  const empValues = filters.employeeRange || [];
  const empArr = Array.isArray(empValues) ? empValues : [empValues];
  const validEmp = empArr.filter(v => v !== undefined && v !== null && String(v).trim() !== "");
  if (validEmp.length > 0) {
    const rangeConditions = validEmp.map(range => {
      const cleanStr = String(range).replace(/\s/g, "");
      const cond = {};
      if (/andmore/i.test(cleanStr) || cleanStr.endsWith("+")) {
        const numStr = cleanStr.replace(/andmore/i, "").replace(/\+$/, "");
        const num = parseInt(numStr, 10);
        if (!Number.isNaN(num)) cond.$gte = num;
      } else if (cleanStr.includes("-")) {
        const parts = cleanStr.split("-").filter(p => p.trim());
        if (parts.length === 2) {
          const minVal = parseInt(parts[0], 10);
          const maxVal = parseInt(parts[1], 10);
          if (!Number.isNaN(minVal)) cond.$gte = minVal;
          if (!Number.isNaN(maxVal)) cond.$lte = maxVal;
        }
      }
      return Object.keys(cond).length ? { organization_num_current_employees: cond } : null;
    }).filter(Boolean);
    if (rangeConditions.length) conditions.push({ $or: rangeConditions });
  }

  // keywords → prefix range on organization_relevant_keywords
  const kwValues = filters.keywords || [];
  const kwArr = Array.isArray(kwValues) ? kwValues : [kwValues];
  const validKws = kwArr.filter(v => v !== undefined && v !== null && String(v).trim() !== "");
  if (validKws.length > 0) {
    conditions.push({
      $or: validKws.map(v => ({
        organization_relevant_keywords: { $gte: v, $lt: v + '\uffff' }
      }))
    });
  }

  const query = conditions.length > 0 ? { $and: conditions } : {};

  console.log("[CompanySearch] Received filters:", JSON.stringify(filters));
  console.log("[CompanySearch] Built query:", JSON.stringify(query));
  console.log("[CompanySearch] page:", page, "limit:", limit);

  // ── Execute MongoDB query (two-stage pagination + smart hint) ──────
  let totalHits = null;
  let companies = [];
  await timed("mongo_company_search", async () => {
    const hint = getCompanyFilterIndex(query);

    // Count — 10s timeout, null on failure
    try {
      const countOpts = { maxTimeMS: 10000 };
      if (hint) countOpts.hint = hint;
      totalHits = await CompaniesCache.countDocuments(query, countOpts);
    } catch (err) {
      console.log("[CompanySearch] Count timeout:", err.message);
    }

    try {
      const execCompanyStage1 = async (q, hintVal, useSkip) => {
        console.log('[CompanySearch STAGE1] Starting with hint:', JSON.stringify(hintVal), 'query:', JSON.stringify(q), 'page:', page);
        let qb = CompaniesCache
          .find(q)
          .limit(limit)
          .batchSize(limit)
          .allowDiskUse()
        .maxTimeMS(120000);
        if (useSkip) {
          qb = qb.skip(skip);
        }
        if (hintVal) qb = qb.hint(hintVal);
        return qb.lean();
      };

      const companyHint = hint;
      let s1Start = Date.now();
      companies = await execCompanyStage1(query, companyHint, true);
      console.log('[CompanySearch STAGE1] Got', companies.length, 'companies in', Date.now() - s1Start, 'ms');
    } catch (err) {
      console.log("[CompanySearch] Hint query failed, falling back:", err.message);
      companies = await CompaniesCache.find(query)
        .skip(skip).limit(limit).allowDiskUse().maxTimeMS(120000).lean();
    }
  }, timings);

  console.log("[CompanySearch] companies count:", companies.length, "totalHits:", totalHits);

  // ── Format results ───────────────────────────────────────────────────
  const results = companies.map((doc) => ({
    _id: String(doc._id),
    _source: doc,
    is_saved: savedContactIdSet.has(String(doc._id)),
    _contactCount: doc._contactCount || 0,
  }));

  timings.total = `${(performance.now() - t_total).toFixed(2)}ms`;

  const nextCursor = results.length === limit
    ? String(companies[companies.length - 1]._id)
    : null;

  const finalResponse = {
    results,
    counts: {
      total: totalHits,
      onPage: results.length,
    },
    page,
    nextCursor,
  };

  await redisClient.set(cacheKey, JSON.stringify(finalResponse), { EX: 300 }).catch(() => {});

  return finalResponse;
};

module.exports = { executeSearch, executeSearchCount, executeCompanySearch, getCompanyFilterIndex, buildMongoQuery };
