// CampusConnect - Background job handlers (Task 8)
// Requiring this file registers every job handler with the queue. It's
// required once, near startup, in server.js.

const queue = require('./queue');

// Simulates a slow, non-critical side effect of registering (e.g. sending
// a real welcome email through a provider like SendGrid/SES). Because it's
// a background job, the registration request itself doesn't wait around
// for this to finish - the person is redirected immediately, and this
// runs afterward, on its own.
queue.registerHandler('welcomeNotification', async (payload) => {
  await new Promise(resolve => setTimeout(resolve, 500)); // simulated network delay
  console.log(`[jobs] 📧 Welcome notification "sent" to ${payload.name} <${payload.email}>`);
});

module.exports = queue;
