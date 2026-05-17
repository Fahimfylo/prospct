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
    console.log("🔍 [Search Request] Incoming filters:", JSON.stringify(filters, null, 2));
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

  // ── Phase 3: ES Search + Count (combined — eliminates redundant queries) ──
  let totalHits = 0;
  let esHits;
  let pageTotalHits;
  await timed("es_search", async () => {
    if (viewType === "total") {
      // "total" view: baseEsQuery === effectiveQuery — single query returns both count + results
      const esResponse = await esClient.search({
        index: "contacts_search",
        from: (page - 1) * limit,
        size: limit,
        track_total_hits: true,
        query: baseEsQuery,
        _source: false,
        ...(debugMode && { profile: true }),
      });
      totalHits = esResponse.hits.total.value;
      pageTotalHits = totalHits;
      esHits = esResponse.hits.hits;
    } else {
      // "saved" / "new": need base count + filtered page results in parallel
      const [countResult, esResponse] = await Promise.all([
        esClient.count({ index: "contacts_search", query: baseEsQuery }),
        esClient.search({
          index: "contacts_search",
          from: (page - 1) * limit,
          size: limit,
          track_total_hits: true,
          query: effectiveQuery,
          _source: false,
          ...(debugMode && { profile: true }),
        }),
      ]);
      totalHits = countResult.count;
      pageTotalHits = esResponse.hits.total.value;
      esHits = esResponse.hits.hits;
    }

    if (debugMode && esResponse?.profile) {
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

  // ── Phase 5: Mongo Result Enrichment ────────────
  // Fetch full contact documents — uses find() + in-memory sort (much faster than aggregate + $indexOfArray)
  let rawContacts;
  await timed("mongo_hydration", async () => {
    const docs = await contacts_v5.find({ _id: { $in: esIds } }).lean();
    const idOrder = new Map(esIds.map((id, i) => [id, i]));
    rawContacts = docs.sort((a, b) => (idOrder.get(a._id) ?? 0) - (idOrder.get(b._id) ?? 0));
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
      effectiveQuery,
      esIds: esIds.slice(0, 10),
    };
  }

  await redisClient.set(cacheKey, JSON.stringify(finalResponse), { EX: 300 });

  return finalResponse;
};

module.exports = { executeSearch };
