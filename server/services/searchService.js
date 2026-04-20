const { performance } = require("perf_hooks");
const contacts_v5 = require("../models/Contacts");
const SavedItem = require("../models/SavedItem");
const SavedContacts = require("../models/SavedContacts");
const redisClient = require("../redisClient.js");
const esClient = require("../config/elasticsearch");
const logger = require("../utils/logger");
const { generateCacheKey, buildBaseQuery, buildEffectiveQuery } = require("../utils/searchQueryBuilder");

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

  const limit = Math.min(
    filters.viewType === "saved" ? 1000 : filters.limit || 25,
    1000,
  );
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
    
    // Process excluded filters
    if (Object.keys(excludedFilters).length > 0) {
      const excludedQuery = buildBaseQuery(excludedFilters);
      if (excludedQuery.bool?.filter?.length > 0) {
        query.bool.must_not = query.bool.must_not || [];
        query.bool.must_not.push(...excludedQuery.bool.filter);
      }
    }
    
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
  let savedContactIds;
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

  // Build a Set for O(1) in-memory is_saved lookups — avoids Mongo $lookup
  const savedContactIdSet = new Set(savedContactIds);

  // If we have list-based filtering, inject those IDs into the effective query
  if (listContactIds.length > 0) {
    baseEsQuery.bool.filter = baseEsQuery.bool.filter || [];
    baseEsQuery.bool.filter.push({ ids: { values: listContactIds } });
  }

  const effectiveQuery = buildEffectiveQuery(baseEsQuery, viewType, savedContactIds);

  // ── Phase 3: ES Count (Total hits for pagination) ─────────────────────────
  let totalHits = 0;
  await timed("es_count", async () => {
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
  }, timings);

  // ── Phase 4: ES Search (Page fetch — IDs only, _source pruned) ───────────
  let esHits;
  let pageTotalHits;
  await timed("es_search", async () => {
    const esResponse = await esClient.search({
      index: "contacts_search",
      from: (page - 1) * limit,
      size: limit,
      track_total_hits: true,
      query: effectiveQuery,
      _source: false,         // ✂ Field Pruning: IDs only — profiles fetched from Mongo
      ...(debugMode && { profile: true }), // 🔬 Profiling: reveals which query clause is expensive
    });
    pageTotalHits = esResponse.hits.total.value;
    esHits = esResponse.hits.hits;

    if (debugMode && esResponse.profile) {
      timings.es_profile_shards = esResponse.profile.shards?.length || 0;
    }
  }, timings);

  if (esHits.length === 0) {
    const savedCountBase = viewType === "saved" ? 0 : 0;
    const newCountBase = viewType === "saved" ? 0 : totalHits;
    timings.total = `${(performance.now() - t_total).toFixed(2)}ms`;
    logger.info("[Search] 0 hits — returning early", { timings, page, viewType });
    return {
      results: [],
      counts: { total: totalHits, new: newCountBase, saved: savedCountBase, onPage: 0 },
      page,
    };
  }

  const esIds = esHits.map((hit) => hit._id);

  // ── Phase 5: Mongo Result Enrichment (Field-pruned projection) ────────────
  // Removing the $lookup — is_saved resolved in-memory using savedContactIdSet
  let rawContacts;
  await timed("mongo_hydration", async () => {
    rawContacts = await contacts_v5.aggregate([
      { $match: { _id: { $in: esIds } } },
      {
        $project: {           // ✂ Field Pruning: only return fields the UI actually renders
          _source: 1,
        },
      },
      { $addFields: { __order: { $indexOfArray: [esIds, "$_id"] } } },
      { $sort: { __order: 1 } },
    ]);
  }, timings);

  // ── In-memory is_saved tagging (replaces $lookup) ─────────────────────────
  const contacts = rawContacts.map((doc) => ({
    ...doc,
    is_saved: savedContactIdSet.has(String(doc._id)),
  }));

  // ── Phase 6: Saved Count (for tab counters) ───────────────────────────────
  let savedCount = 0;
  let newCount = 0;

  await timed("es_saved_count", async () => {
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
      effectiveQuery,
      esIds: esIds.slice(0, 10),
    };
  }

  await redisClient.set(cacheKey, JSON.stringify(finalResponse), { EX: 30 });

  return finalResponse;
};

module.exports = { executeSearch };
