// CampusConnect - Response caching middleware (Task 8)
// Wraps a GET route so its JSON response is cached for `ttlMs`. Sends
// X-Cache: HIT or MISS so caching behavior is visible/testable from the
// outside (curl -i, browser devtools) rather than being invisible.
//
// Cache invalidation is manual and explicit: server.js calls
// cache.delete(key) right after any create/update/delete of the
// underlying resource, so nobody is ever served stale data after a
// write - see the lostFoundCacheKey / eventsCacheKey usage in server.js.

const cache = require('../utils/cache');

function cacheResponse(key, ttlMs) {
  return function (req, res, next) {
    const cached = cache.get(key);
    if (cached !== undefined) {
      res.set('X-Cache', 'HIT');
      return res.json(cached);
    }

    res.set('X-Cache', 'MISS');

    // Wrap res.json so whatever the route handler sends gets cached too,
    // without the route handler needing to know caching exists at all.
    const originalJson = res.json.bind(res);
    res.json = function (body) {
      cache.set(key, body, ttlMs);
      return originalJson(body);
    };

    next();
  };
}

module.exports = { cacheResponse };
