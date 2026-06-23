const contacts_v5 = require("../models/Contacts");
const redisClient = require("../redisClient");

const CACHE_KEY = "count:total:nofilter";
const CACHE_TTL = 3600;

async function getTotalCount() {
  try {
    const cached = await redisClient.get(CACHE_KEY);
    if (cached !== null) {
      return parseInt(cached, 10);
    }
  } catch (err) {
    // Redis unavailable — fall through to DB count
  }

  const count = await contacts_v5.estimatedDocumentCount();

  try {
    await redisClient.set(CACHE_KEY, String(count), { EX: CACHE_TTL });
  } catch (err) {
    // Non-critical cache write failure
  }

  return count;
}

async function refreshTotalCount() {
  const count = await contacts_v5.estimatedDocumentCount();

  try {
    await redisClient.set(CACHE_KEY, String(count), { EX: CACHE_TTL });
  } catch (err) {
    // Non-critical cache write failure
  }

  return count;
}

module.exports = { getTotalCount, refreshTotalCount };
