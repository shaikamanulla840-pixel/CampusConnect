// CampusConnect - Auth middleware (Task 6)
// Two levels of protection:
//   attachUser  - soft. Runs on every request. If a valid JWT cookie is
//                 present, attaches req.user (and res.locals.currentUser
//                 for the views). Never blocks the request either way.
//   requireAuth - hard. Used on routes that require a logged-in user
//                 (creating/editing/deleting). Redirects HTML requests to
//                 /login, and returns a 401 JSON error for API requests.

const jwt = require('jsonwebtoken');

// In a real deployment this MUST come from an environment variable - the
// fallback here only exists so the app can run out of the box for a demo/
// internship submission. See README "Task 6" for how to set a real secret.
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-insecure-secret-change-me';
const JWT_EXPIRES_IN = '7d';
const COOKIE_NAME = 'cc_token';

function signToken(user) {
  return jwt.sign({ sub: user.id, name: user.name, email: user.email }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN
  });
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,       // not readable from client-side JS - blocks XSS token theft
    sameSite: 'lax',      // reasonable CSRF baseline for a same-site app
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matches JWT_EXPIRES_IN
    // secure: true      // uncomment once served over HTTPS in production
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

// Soft check - never blocks the request, just attaches user info if present.
function attachUser(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  req.user = null;

  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = { id: payload.sub, name: payload.name, email: payload.email };
    } catch (err) {
      // Invalid/expired token - treat as logged out rather than erroring.
      req.user = null;
    }
  }

  res.locals.currentUser = req.user;
  next();
}

// Hard check - blocks the request if not logged in.
function requireAuth(req, res, next) {
  if (req.user) return next();

  const wantsJson = req.originalUrl.startsWith('/api/') ||
    req.get('Accept') === 'application/json' ||
    req.xhr;

  if (wantsJson) {
    return res.status(401).json({ errors: [{ field: null, message: 'You must be logged in to do that.' }] });
  }

  return res.redirect('/login?next=' + encodeURIComponent(req.originalUrl));
}

module.exports = {
  signToken,
  setAuthCookie,
  clearAuthCookie,
  attachUser,
  requireAuth,
  COOKIE_NAME
};
