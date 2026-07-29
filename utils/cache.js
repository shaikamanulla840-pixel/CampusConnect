// CampusConnect - Server-side cache (Task 8)
// A minimal in-memory cache with per-key TTL. Good enough for a single
// server instance; the standard next step for a multi-instance deployment
// would be swapping this for Redis (the interface below - get/set/delete -
// maps almost directly onto a Redis client, so that swap wouldn't require
// touching any calling code, the same fallback pattern used for MongoDB
// in db.js/store.js).

class SimpleCache {
  constructor() {
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value, ttlMs) {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key) {
    this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }
}

module.exports = new SimpleCache();
