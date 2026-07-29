// CampusConnect - Scheduled background task (Task 8)
// Every CLEANUP_INTERVAL_MS, checks for events whose date has already
// passed and removes them from the active list - keeps the Events page
// tidy without anyone having to manually delete old events. This also
// invalidates the events cache (Task 8 caching) whenever it actually
// removes something, so the list doesn't keep serving a stale cached
// response with events that no longer exist.

const store = require('../store');
const cache = require('../utils/cache');

const CLEANUP_INTERVAL_MS = Number(process.env.EVENT_CLEANUP_INTERVAL_MS) || 60 * 60 * 1000; // hourly by default

function startScheduler(eventsCacheKey) {
  const timer = setInterval(async () => {
    try {
      const removedCount = await store.events.deleteExpired();
      if (removedCount > 0) {
        cache.delete(eventsCacheKey);
        console.log(`[scheduler] 🧹 Archived ${removedCount} past event(s).`);
      }
    } catch (err) {
      console.error('[scheduler] Event cleanup job failed:', err.message);
    }
  }, CLEANUP_INTERVAL_MS);

  // Don't let this recurring timer keep the process alive on its own if
  // everything else has shut down (relevant for tests/scripts, harmless
  // for a normal long-running server).
  if (timer.unref) timer.unref();

  console.log(`[scheduler] Event cleanup job scheduled every ${CLEANUP_INTERVAL_MS / 1000}s.`);
  return timer;
}

module.exports = { startScheduler, CLEANUP_INTERVAL_MS };
