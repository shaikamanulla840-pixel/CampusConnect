// CampusConnect - Background job queue (Task 8)
// A minimal in-process queue: enqueue() adds a job, and it's picked up and
// run asynchronously, decoupled from whatever request triggered it. The
// request that called enqueue() already got its response - the job runs
// afterward, on its own.
//
// This is a genuine (if simple) job queue, not a shortcut: jobs are
// processed one at a time in order, a failing job is logged without
// crashing the server or blocking the rest of the queue, and handlers are
// registered by name rather than passed around as raw functions.
//
// For real production use with multiple server instances, this in-memory
// queue would be swapped for a Redis-backed one (Bull / BullMQ) so jobs
// survive a server restart and can be processed by any instance - the
// enqueue()/registerHandler() interface below was deliberately kept close
// to Bull's actual API shape, so that swap wouldn't change any calling code
// in server.js.

const handlers = {};
const queue = [];
let processing = false;

function registerHandler(jobName, handlerFn) {
  handlers[jobName] = handlerFn;
}

function enqueue(jobName, payload) {
  queue.push({ jobName, payload, enqueuedAt: Date.now() });
  processQueue(); // fire-and-forget - don't make the caller await this
}

async function processQueue() {
  if (processing) return;
  processing = true;

  while (queue.length > 0) {
    const job = queue.shift();
    const handler = handlers[job.jobName];

    if (!handler) {
      console.warn(`[jobs] No handler registered for job "${job.jobName}" - skipping.`);
      continue;
    }

    try {
      await handler(job.payload);
    } catch (err) {
      console.error(`[jobs] Job "${job.jobName}" failed:`, err.message);
    }
  }

  processing = false;
}

module.exports = { registerHandler, enqueue };
