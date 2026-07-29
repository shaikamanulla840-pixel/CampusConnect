// CampusConnect - Request logging middleware (Task 8)
// Logs method, path, status code, and response time for every request.
// Also attaches a short request id (req.id) so a single request's log
// line and any error it triggers can be correlated in the console.

const crypto = require('crypto');

function requestLogger(req, res, next) {
  req.id = crypto.randomUUID().slice(0, 8);
  const startedAt = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const timestamp = new Date().toISOString();
    console.log(
      `[${timestamp}] [${req.id}] ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms`
    );
  });

  next();
}

module.exports = requestLogger;
