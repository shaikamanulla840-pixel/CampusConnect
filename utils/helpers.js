// CampusConnect - Shared route helpers

// Wraps an async route handler so any rejected promise / thrown error is
// forwarded to Express's error-handling middleware instead of crashing the
// process or hanging the request. Used on every route that talks to the
// database, since those are all async now (Task 6).
function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// A small custom error class so route handlers can throw a specific status
// code + user-facing message, and have the centralized error handler (Task
// 7) respond appropriately without every route duplicating that logic.
class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.expose = true; // safe to show this message to the client
  }
}

// True if the logged-in user (req.user) owns the given resource. Legacy/
// seed data has createdBy === null and is owned by nobody, by design - it's
// read-only demo content, not editable through the UI or API.
function isOwner(resource, user) {
  return !!(resource && user && resource.createdBy && resource.createdBy === user.id);
}

module.exports = { asyncHandler, AppError, isOwner };
