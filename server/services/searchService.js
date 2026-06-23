const { performance } = require("perf_hooks");
const contacts_v5 = require("../models/Contacts");
const SavedItem = require("../models/SavedItem");
const SavedContacts = require("../models/SavedContacts");
const redisClient = require("../redisClient.js");
const esClient = require("../config/elasticsearch");
const logger = require("../utils/logger");
const parseNumber = require("../utils/parseNumber");
const { generateCacheKey, buildBaseQuery, buildEffectiveQuery, fieldConfig } = require("../utils/searchQueryBuilder");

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

// ── Build a MongoDB query from the same filters that buildBaseQuery uses ──
function buildMongoQuery(filters, viewType, savedContactIds, listContactIds) {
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
        const targetEsFields = config.esField ? [config.esField] : [key];
        for (const val of validValues) {
          const q = config.transform ? config.transform(val) : val;
          // Prefix regex (^) uses indexes; substring regex forces collection scan.
          // Filters with usePrefix: true are autocomplete-style (city, company, email, etc.)
          // where users type the beginning of a value — prefix match suffices.
          const pattern = config.usePrefix ? `^${escapeRegex(q)}` : escapeRegex(q);
          const regex = new RegExp(pattern, 'i');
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
          const pattern = config.usePrefix ? `^${escapeRegex(v)}` : escapeRegex(v);
          return { [toMongoPath(esField)]: { $regex: pattern, $options: 'i' } };
        });
        conditions.push({ $or: should });
        break;
      }
      case "match_phrase_prefix": {
        const esField = config.esField || key;
        if (validValues[0].length > 2) {
          if (esField === "full_name") {
            // full_name does not exist in MongoDB _source — search person_first/last_name instead
            const prefix = `^${escapeRegex(validValues[0])}`;
            conditions.push({
              $or: [
                { '_source.person_first_name_unanalyzed': { $regex: prefix, $options: 'i' } },
                { '_source.person_last_name_unanalyzed':  { $regex: prefix, $options: 'i' } },
              ]
            });
          } else {
            conditions.push({ [toMongoPath(esField)]: { $regex: `^${escapeRegex(validValues[0])}`, $options: 'i' } });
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
        const targetEsFields = config.esFields || [config.esField];
        const should = [];
        for (const val of validValues) {
          // Prefix regex — location/zip autocomplete searches are always prefix-based
          const pattern = `^${escapeRegex(val)}`;
          const orClause = targetEsFields.map(esField => ({
            [toMongoPath(esField)]: { $regex: pattern, $options: 'i' }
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
          const pattern = `^${escapeRegex(val)}`;
          should.push(
            { [toMongoPath(esField)]: { $regex: pattern, $options: 'i' } },
            { [toMongoPath("company_website")]: { $regex: pattern, $options: 'i' } }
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

  // ── foundedYear ─────────────────────────────────────────────────────────
  if (filters.foundedYear && typeof filters.foundedYear === "object") {
    const { minYear, maxYear } = filters.foundedYear;
    const cond = {};
    if (minYear) cond.$gte = parseInt(minYear, 10);
    if (maxYear) cond.$lte = parseInt(maxYear, 10);
    if (Object.keys(cond).length) {
      conditions.push({
        $or: [
          { [toMongoPath("founded_year")]: cond },
          { [toMongoPath("organization_founded_year")]: cond },
        ]
      });
    }
  }

  // ── emailType ───────────────────────────────────────────────────────────
  if (filters.emailType && Array.isArray(filters.emailType) && filters.emailType.length > 0) {
    const should = filters.emailType.map(domain => ({
      // Prefix regex — email domain filter (@gmail.com → match start of domain)
      [toMongoPath("email")]: { $regex: `^${escapeRegex(domain.toLowerCase())}`, $options: 'i' }
    }));
    conditions.push({ $or: should });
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



// --------------------------------------------------------------------------

// ─── Timing Decorator ────────────────────────────────────────────────────────
// Wraps an async fn and records wall-clock ms elapsed under a label.
const timed = async (label, fn, timings) => {
  const t0 = performance.now();
  const result = await fn();
  timings[label] = `${(performance.now() - t0).toFixed(2)}ms`;
  return result;
};

const executeSearch = async ({ userId, filters = {}, excludedFilters = {}, debugMode = false, forceRefresh = false }) => {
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

  // ── Phase 1: Query Construction ───────────────────────────────────────────
  const baseEsQuery = await timed("query_build", async () => {
    const query = buildBaseQuery(filters);
    return query;
  }, timings);

  // ── Phase 1.5: List ID Resolution ─────────────────────────────────────────
  let listContactIds = [];
  if (filters.list && Array.isArray(filters.list) && filters.list.length > 0) {
    const List = require("../models/List");
    const SavedContacts = require("../models/SavedContacts");
    
    await timed("list_id_resolution", async () => {
      // 1. Find the lists
      const lists = await List.find({ 
        userId, 
        name: { $in: filters.list } 
      }).select("_id").lean();
      
      const listIds = lists.map(l => l._id);
      
      if (listIds.length > 0) {
        // 2. Find SavedContacts that belong to these lists
        const savedContacts = await SavedContacts.find({
          userId,
          listIds: { $in: listIds }
        }).select("contactId").lean();
        
        listContactIds = savedContacts.map(sc => sc.contactId);
      }
    }, timings);
  }

  // ── Phase 2: Saved IDs Hydration (Mongo Metadata) ────────────────────────
  // Cached in Redis because saved IDs change infrequently
  let savedContactIds;
  const savedIdsCacheKey = `savedIds:${userId}`;
  const cachedSavedIds = await timed("saved_ids_cache_check", () =>
    redisClient.get(savedIdsCacheKey).catch(() => null), timings);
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
      redisClient.set(savedIdsCacheKey, JSON.stringify(savedContactIds), { EX: 300 }).catch(() => {});
    }, timings);
  }

  // Build a Set for O(1) in-memory is_saved lookups — avoids Mongo $lookup
  const savedContactIdSet = new Set(savedContactIds);

  // If we have list-based filtering, inject those IDs into the effective query
  if (listContactIds.length > 0) {
    baseEsQuery.bool.filter = baseEsQuery.bool.filter || [];
    baseEsQuery.bool.filter.push({ ids: { values: listContactIds } });
  }

  const effectiveQuery = buildEffectiveQuery(baseEsQuery, viewType, savedContactIds);
  let totalHits = 0;
  let esHits;
  let pageTotalHits;
  let esResponse;
  await timed("es_search", async () => {
    if (viewType === "total") {
      esResponse = await esClient.search({
        index: "contacts_search",
        from: (page - 1) * limit,
        size: limit,
        track_total_hits: true,
        query: baseEsQuery,
        ...(debugMode && { profile: true }),
      });
      totalHits = esResponse.hits.total.value;
      pageTotalHits = totalHits;
      esHits = esResponse.hits.hits;
    } else {
      const [countResult, searchResponse] = await Promise.all([
        esClient.count({ index: "contacts_search", query: baseEsQuery }),
        esClient.search({
          index: "contacts_search",
          from: (page - 1) * limit,
          size: limit,
          track_total_hits: true,
          query: effectiveQuery,
          ...(debugMode && { profile: true }),
        }),
      ]);
      totalHits = countResult.count;
      pageTotalHits = searchResponse.hits.total.value;
      esHits = searchResponse.hits.hits;
      esResponse = searchResponse;
    }
    if (esResponse?.profile) {
      timings.es_profile_shards = esResponse.profile.shards?.length || 0;
    }
  }, timings);

  if (esHits.length === 0) {
    timings.total = `${(performance.now() - t_total).toFixed(2)}ms`;
    logger.info("[Search] 0 hits — returning early", { timings, page, viewType });
    return {
      results: [],
      counts: { total: pageTotalHits, new: pageTotalHits, saved: 0, onPage: 0 },
      page,
    };
  }

  // ── In-memory is_saved tagging ─────────────────────────────────────────────
  const contacts = esHits.map((hit) => ({
    _id: hit._id,
    _source: hit._source || {},
    is_saved: savedContactIdSet.has(String(hit._id)),
  }));

  // ── MongoDB enrichment: fetch social fields like the export does ──────
  // The export queries contacts_v5.find({ _id: { $in: ids } }).lean() with
  // no projection, getting the full _source. We do the same here to merge
  // social/domain fields that are missing from the ES index.
  const mongoIds = contacts.map(c => c._id).filter(Boolean);
  if (mongoIds.length > 0) {
    try {
      const mongoDocs = await contacts_v5.find(
        { _id: { $in: mongoIds } },
        {
          '_source.organization_website_url': 1,
          '_source.organization_facebook_url': 1,
          '_source.organization_twitter_url': 1,
          '_source.organization_linkedin_numerical_urls': 1,
          '_source.organization_domain': 1,
          '_source.organization_linkedin_url': 1,
          '_source.website': 1,
          '_source.facebookUrl': 1,
          '_source.twitterUrl': 1,
          '_source.linkedinUrl': 1,
          '_source.person_linkedin_url': 1,
          '_source.companyLinkedinUrl': 1,
          '_source.company_linkedin_url': 1,
          '_source.facebook_url': 1,
          '_source.twitter_url': 1,
        },
      ).lean();
      const mongoMap = {};
      for (const doc of mongoDocs) {
        if (doc._source) mongoMap[doc._id] = doc._source;
      }
      for (const contact of contacts) {
        const src = mongoMap[contact._id];
        if (!src) continue;
        const es = contact._source;
        if (src.organization_website_url != null) {
          es.organization_website_url = src.organization_website_url;
          es.website = src.organization_website_url;
        }
        if (src.organization_facebook_url != null) es.organization_facebook_url = src.organization_facebook_url;
        else if (src.facebookUrl != null) es.organization_facebook_url = src.facebookUrl;
        else if (src.facebook_url != null) es.organization_facebook_url = src.facebook_url;
        if (src.organization_twitter_url != null) es.organization_twitter_url = src.organization_twitter_url;
        else if (src.twitterUrl != null) es.organization_twitter_url = src.twitterUrl;
        else if (src.twitter_url != null) es.organization_twitter_url = src.twitter_url;
        if (src.organization_linkedin_numerical_urls != null) es.organization_linkedin_numerical_urls = src.organization_linkedin_numerical_urls;
        if (src.organization_domain != null) {
          es.organization_domain = src.organization_domain;
          es.company_domain = src.organization_domain;
        }
        if (src.organization_linkedin_url != null) es.organization_linkedin_url = src.organization_linkedin_url;
        else if (src.companyLinkedinUrl != null) es.organization_linkedin_url = Array.isArray(src.companyLinkedinUrl) ? src.companyLinkedinUrl[0] : src.companyLinkedinUrl;
        else if (src.company_linkedin_url != null) es.organization_linkedin_url = src.company_linkedin_url;
        else if (src.linkedinUrl != null) es.organization_linkedin_url = src.linkedinUrl;
        else if (src.person_linkedin_url != null) es.organization_linkedin_url = src.person_linkedin_url;
        if (src.website != null && !es.website) es.website = src.website;
      }
    } catch (err) {
      logger.error('[Search] MongoDB enrichment failed: ' + err.message);
    }
  }

  // ── Saved Count (ES) ────────────────────────────────────────────────────
  let savedCount = 0;
  let newCount = 0;
  await timed("es_saved_count", async () => {
    if (viewType === "saved") {
      savedCount = savedContactIds.length;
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
          console.error("Error counting saved items in searchService:", countError);
          savedCount = savedContactIds.length;
        }
      } else {
        savedCount = 0;
      }
      newCount = Math.max(0, totalHits - savedCount);
    }
  }, timings);

  timings.total = `${(performance.now() - t_total).toFixed(2)}ms`;
  logger.info("[Search] Execution complete", { timings, page, viewType, totalHits, onPage: contacts.length });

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

  if (debugMode) {
    finalResponse.debug = {
      timings,
      baseEsQuery,
      esIds: esHits.slice(0, 10).map(h => h._id),
    };
  }

  await redisClient.set(cacheKey, JSON.stringify(finalResponse), { EX: 300 });

  return finalResponse;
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
const executeCompanySearch = async ({ userId, filters = {}, excludedFilters = {}, debugMode = false }) => {
  const t_total = performance.now();
  const timings = {};

  const limit = Math.min(filters.limit || 25, 10000);
  const page = parseInt(filters.currentPage) || parseInt(filters.page) || 1;
  const skip = (page - 1) * limit;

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

  // ── Build ES query from filters ──────────────────────────────────────
  const baseQuery = buildBaseQuery({ ...filters, hasCompany: true });

  // ── ES composite aggregation: company dedup ──────────────────────────
  // Uses organization_name.keyword as primary dedup field.
  // Records without organization_name are grouped by company_name.keyword.
  // Collects enough unique companies to satisfy the current page + limit.
  // totalHits is the actual number of unique companies collected in this
  // pass. The client uses the separate count endpoint for accurate totals.
  let totalHits = 0;
  let companies = [];
  const uniqueCompanies = new Set();
  let afterKey = null;
  let hasMore = true;
  let iterations = 0;
  const MAX_ITERATIONS = 500;
  const requiredHits = skip + limit;

  await timed("es_company_search", async () => {
    while (hasMore && iterations < MAX_ITERATIONS && companies.length < requiredHits) {
      iterations++;
      // Only fetch as many buckets as we need (plus headroom for dedup)
      const remaining = requiredHits - companies.length;
      const aggsSize = Math.min(remaining + 50, 100000);
      const response = await esClient.search({
        index: "contacts_search",
        size: 0,
        body: {
          query: baseQuery,
          aggs: {
            companies: {
              composite: {
                size: aggsSize,
                sources: [
                  { org: { terms: { field: "organization_name.keyword", missing_bucket: true } } },
                  { name: { terms: { field: "company_name.keyword", missing_bucket: true } } },
                ],
                ...(afterKey ? { after: afterKey } : {})
              },
              aggs: {
                sample: {
                  top_hits: {
                    size: 1,
                    _source: true,
                  }
                }
              }
            }
          }
        }
      });

      const buckets = response.aggregations?.companies?.buckets || [];
      buckets.forEach(bucket => {
        const org = bucket.key?.org;
        const name = bucket.key?.name;
        const dedupKey = org && org !== "[missing]" ? `org:${org}` :
                         name && name !== "[missing]" ? `name:${name}` : null;
        if (dedupKey && !uniqueCompanies.has(dedupKey)) {
          uniqueCompanies.add(dedupKey);
          const hit = bucket.sample?.hits?.hits?.[0];
          companies.push({
            dedupKey,
            _id: hit?._id,
            _source: hit?._source || {},
            _contactCount: bucket.doc_count,
          });
        }
      });

      afterKey = response.aggregations?.companies?.after_key;
      hasMore = !!afterKey && buckets.length === aggsSize;
    }

    totalHits = companies.length;
  }, timings);

  // ── Paginate results ─────────────────────────────────────────────────
  const pageCompanies = companies.slice(skip, skip + limit);

  // ── Format results ───────────────────────────────────────────────────
  const results = pageCompanies.map((item) => ({
    _id: item._id,
    _source: item._source,
    is_saved: savedContactIdSet.has(String(item._id)),
    _contactCount: item._contactCount,
  }));

  timings.total = `${(performance.now() - t_total).toFixed(2)}ms`;

  return {
    results,
    counts: {
      total: totalHits,
      onPage: results.length,
    },
    page,
  };
};

module.exports = { executeSearch, executeCompanySearch };
