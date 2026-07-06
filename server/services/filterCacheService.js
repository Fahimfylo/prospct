const redisClient = require('../redisClient');
const { canonicalFilterKey } = require('../utils/filterKeyHasher');

const LAYER_TTL = 180;
const MAX_LAYER_ELEMS = 50000;
const MEMORY_LIMIT = 30 * 1024 * 1024;
const MEMORY_RATIO_LIMIT = 0.70;

// ── 3b: Ancestor lookup (read-only Redis, no writes) ────────────────────────

async function findAncestorKey(userId, filters, excludedFilters) {
  const currentHash = canonicalFilterKey(userId, filters, excludedFilters);
  const currentKey = `idset:v1:${currentHash}`;

  try {
    const exists = await redisClient.exists(currentKey);
    if (exists) return { key: currentKey, fullHit: true };
  } catch { /* fall through */ }

  const filterKeys = Object.keys(filters || {}).filter(
    k => !['cursor', 'batchMode', 'limit', 'currentPage', 'page', 'viewType'].includes(k)
  );
  let best = null;
  let bestCard = Infinity;

  for (const removeKey of filterKeys) {
    const sub = { ...filters };
    delete sub[removeKey];
    const hash = canonicalFilterKey(userId, sub, excludedFilters);
    const key = `idset:v1:${hash}`;
    try {
      const card = await redisClient.sCard(key);
      if (card !== null && card > 0 && card < bestCard) {
        best = { key, removedKey: removeKey, card };
        bestCard = card;
      }
    } catch { /* skip */ }
  }

  return best
    ? { key: best.key, fullHit: false, removedFilter: best.removedKey, ancestorCard: best.card }
    : null;
}

// ── 3c: Layer builder (full-ID fetch from MongoDB + SADD to Redis) ──────────

async function isRedisHot() {
  try {
    const raw = await redisClient.info('memory');
    const m = raw.match(/used_memory:(\d+)/);
    if (!m) return true;
    return parseInt(m[1]) / MEMORY_LIMIT > MEMORY_RATIO_LIMIT;
  } catch { return true; }
}

async function countMatching(mongoQuery) {
  try {
    const Contacts = require('../models/Contacts');
    return await Contacts.countDocuments(mongoQuery, { maxTimeMS: 5000 });
  } catch { return Infinity; }
}

async function buildLayer(userId, filters, excludedFilters, mongoQuery) {
  if (await isRedisHot()) {
    console.log('[FilterCache] SKIP build — Redis memory >70%');
    return false;
  }

  const count = await countMatching(mongoQuery);
  if (count === 0) {
    return false;
  }
  if (count > MAX_LAYER_ELEMS) {
    console.log(`[FilterCache] SKIP build — ${count} matches > ${MAX_LAYER_ELEMS} cap`);
    return false;
  }

  const ids = [];
  try {
    const Contacts = require('../models/Contacts');
    const cursor = Contacts.find(mongoQuery, { _id: 1 })
      .batchSize(5000)
      .lean()
      .cursor();
    for await (const doc of cursor) {
      ids.push(String(doc._id));
    }
  } catch (e) {
    console.log('[FilterCache] Fetch failed:', e.message);
    return false;
  }

  const hash = canonicalFilterKey(userId, filters, excludedFilters);
  const key = `idset:v1:${hash}`;
  try {
    await redisClient.sAdd(key, ids);
    await redisClient.expire(key, LAYER_TTL);
    console.log(`[FilterCache] BUILT ${key}: ${ids.length} ids, TTL ${LAYER_TTL}s`);
    return true;
  } catch (e) {
    console.log('[FilterCache] Redis write failed:', e.message);
    return false;
  }
}

// ── 3d: Intersection (SINTERSTORE ancestor × new-filter-only) ───────────────

async function intersectAncestor(ancestorKey, newFilterKey, destKey) {
  try {
    const before = Date.now();
    await redisClient.sInterStore(destKey, [ancestorKey, newFilterKey]);
    await redisClient.expire(destKey, LAYER_TTL);
    await redisClient.del(newFilterKey);
    const card = await redisClient.sCard(destKey);
    console.log(`[FilterCache] INTERSECT ${ancestorKey} ∩ ${newFilterKey} → ${destKey}: ${card} ids, ${Date.now() - before}ms`);
    return destKey;
  } catch (e) {
    console.log('[FilterCache] Intersect failed:', e.message);
    return null;
  }
}

module.exports = { findAncestorKey, buildLayer, intersectAncestor, canonicalFilterKey, isRedisHot };
