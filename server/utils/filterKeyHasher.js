const crypto = require('crypto');

function canonicalFilterKey(userId, filters, excludedFilters) {
  const stripKeys = (obj, exclude) => {
    if (!obj || typeof obj !== 'object') return {};
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (exclude.has(k)) continue;
      if (Array.isArray(v)) {
        out[k] = [...v].sort();
      } else if (v && typeof v === 'object' && !Array.isArray(v)) {
        const sorted = {};
        Object.keys(v).sort().forEach(rk => { sorted[rk] = v[rk]; });
        out[k] = sorted;
      } else {
        out[k] = v;
      }
    }
    return out;
  };

  const exclude = new Set(['cursor', 'batchMode', 'limit', 'currentPage', 'page']);
  const canon = {
    userId,
    filters: stripKeys(filters, exclude),
    excludedFilters: stripKeys(excludedFilters, exclude),
  };
  return crypto.createHash('sha1').update(JSON.stringify(canon)).digest('hex').slice(0, 16);
}

module.exports = { canonicalFilterKey };
