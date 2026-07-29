// CampusConnect - Student Community Portal
// Cognifyz Full Stack Development Internship
// Task 1: HTML Structure and Basic Server Interaction
// Task 2: Server-Side Validation for form submissions
// Task 3: (styling/responsive design lives in views + public/style.css)
// Task 4: Complex validation rules (duplicate detection, date range) + 404 handler
// Task 5: RESTful JSON API (/api/lostfound, /api/events) for Edit/Delete from the front end
// Task 6: MongoDB persistence (via store.js) + JWT authentication + authorization checks
// Task 7: External API integration (weather, front-end), rate limiting, centralized error handling
// Task 8: Request logging middleware, server-side response caching, background job queue + scheduler

require('dotenv').config();

const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const path = require('path');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');

const { connectDB } = require('./db');
const store = require('./store');
const { attachUser, requireAuth, signToken, setAuthCookie, clearAuthCookie } = require('./middleware/auth');
const { validateRegistration, validateLogin, getPasswordStrength } = require('./utils/authValidators');
const { asyncHandler, AppError, isOwner } = require('./utils/helpers');
const requestLogger = require('./middleware/logger');
const { cacheResponse } = require('./middleware/cache');
const cache = require('./utils/cache');
const jobQueue = require('./jobs/handlers'); // requiring this registers all job handlers
const { startScheduler } = require('./jobs/scheduler');

const app = express();
const PORT = process.env.PORT || 3000;

// Task 8: cache keys + TTL for the two list endpoints. 30s is short enough
// that a create/edit/delete anywhere else feels "instant enough" even if
// an invalidation call were ever missed, while still meaningfully cutting
// down repeated identical reads (e.g. several browser tabs open at once).
const LOSTFOUND_CACHE_KEY = 'lostfound:all';
const EVENTS_CACHE_KEY = 'events:all';
const CACHE_TTL_MS = 30 * 1000;

// ---------- View Engine Setup (Server-Side Rendering) ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ---------- Middleware ----------
app.use(requestLogger);                              // Task 8: logs every request
app.use(bodyParser.urlencoded({ extended: true })); // classic HTML forms (Task 1-4)
app.use(express.json());                            // JSON bodies for the REST API (Task 5)
app.use(cookieParser());                             // reads the JWT cookie (Task 6)
app.use(express.static(path.join(__dirname, 'public')));
app.use(attachUser);                                 // soft auth check on every request (Task 6)

// ---------- Task 7: Rate limiting ----------
// Auth routes get a tighter limit to slow down brute-force login/registration
// attempts. General API routes get a looser one, mostly to protect against
// runaway scripts rather than a real human using the site.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { errors: [{ field: null, message: 'Too many attempts. Please wait a few minutes and try again.' }] }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { errors: [{ field: null, message: 'Too many requests. Please slow down and try again shortly.' }] }
});

app.use('/api/', apiLimiter);
app.use('/login', authLimiter);
app.use('/register', authLimiter);

// ============================================================
// Task 2/4 validation helpers (unchanged from earlier tasks)
// ============================================================
function isFilled(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeContact(value) {
  const trimmed = (value || '').trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(trimmed) ? trimmed.toLowerCase() : trimmed;
}

function isValidContact(value) {
  if (!isFilled(value)) return false;
  const trimmed = value.trim();
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phone = /^[+]?[\d\s-]{7,15}$/;
  return email.test(trimmed) || phone.test(trimmed);
}

const DESCRIPTION_MIN = 10;
const DESCRIPTION_MAX = 500;

function validateDescription(value) {
  const trimmed = (value || '').trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length < DESCRIPTION_MIN) {
    return `Description should be at least ${DESCRIPTION_MIN} characters, or left empty.`;
  }
  if (trimmed.length > DESCRIPTION_MAX) {
    return `Description should be under ${DESCRIPTION_MAX} characters.`;
  }
  return null;
}

// Task 4's duplicate check now lives behind store.lostFound.findDuplicate()
// so it works the same way whether the data is in MongoDB or in memory.
// That makes this function async, unlike Tasks 1-4.
async function validateLostFoundItem(body, excludeId) {
  const errors = [];

  if (!isFilled(body.itemName) || body.itemName.trim().length < 3) {
    errors.push({ field: 'itemName', message: 'Item name is required (min 3 characters).' });
  }
  if (!isFilled(body.location)) {
    errors.push({ field: 'location', message: 'Location is required.' });
  }
  if (!isValidContact(body.contact)) {
    errors.push({ field: 'contact', message: 'Enter a valid email address or phone number.' });
  }
  if (body.type !== 'lost' && body.type !== 'found') {
    errors.push({ field: 'type', message: 'Status must be either "lost" or "found".' });
  }
  const descriptionError = validateDescription(body.description);
  if (descriptionError) {
    errors.push({ field: 'description', message: descriptionError });
  }

  if (errors.length === 0 && await store.lostFound.findDuplicate(body.type, body.itemName, body.location, excludeId)) {
    errors.push({
      field: 'itemName',
      message: 'An identical open report already exists for this item and location.'
    });
  }

  return errors;
}

function validateEvent(body) {
  const errors = [];

  if (!isFilled(body.title) || body.title.trim().length < 3) {
    errors.push({ field: 'title', message: 'Event title is required (min 3 characters).' });
  }
  if (!isFilled(body.location)) {
    errors.push({ field: 'location', message: 'Location is required.' });
  }
  if (!isFilled(body.date) || isNaN(Date.parse(body.date))) {
    errors.push({ field: 'date', message: 'Enter a valid date.' });
  } else {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const enteredDate = new Date(body.date);

    if (enteredDate < today) {
      errors.push({ field: 'date', message: 'Event date cannot be in the past.' });
    } else {
      const maxFutureDate = new Date(today);
      maxFutureDate.setFullYear(maxFutureDate.getFullYear() + 2);
      if (enteredDate > maxFutureDate) {
        errors.push({ field: 'date', message: 'Event date should be within the next 2 years.' });
      }
    }
  }
  const descriptionError = validateDescription(body.description);
  if (descriptionError) {
    errors.push({ field: 'description', message: descriptionError });
  }

  return errors;
}

// ============================================================
// Page routes - Home
// ============================================================
app.get('/', asyncHandler(async (req, res) => {
  const [lostFoundItems, events] = await Promise.all([store.lostFound.getAll(), store.events.getAll()]);
  res.render('index', {
    activePage: 'home',
    lostFoundCount: lostFoundItems.length,
    eventsCount: events.length
  });
}));

// ============================================================
// Task 6: Authentication routes
// ============================================================
app.get('/register', (req, res) => {
  res.render('register', { activePage: 'register', errors: [], oldInput: {} });
});

app.post('/register', asyncHandler(async (req, res) => {
  const errors = validateRegistration(req.body);

  if (errors.length === 0) {
    const existing = await store.users.findByEmail(req.body.email);
    if (existing) {
      errors.push({ field: 'email', message: 'An account with this email already exists.' });
    }
  }

  if (errors.length > 0) {
    return res.status(400).render('register', {
      activePage: 'register',
      errors,
      oldInput: { name: req.body.name, email: req.body.email }
    });
  }

  const passwordHash = await bcrypt.hash(req.body.password, 10);
  const user = await store.users.create({ name: req.body.name, email: req.body.email, passwordHash });

  // Task 8: background job - the request doesn't wait for this. It's
  // queued and processed asynchronously, after the redirect below has
  // already been sent to the browser.
  jobQueue.enqueue('welcomeNotification', { name: user.name, email: user.email });

  const token = signToken(user);
  setAuthCookie(res, token);
  res.redirect('/');
}));

app.get('/login', (req, res) => {
  res.render('login', { activePage: 'login', errors: [], oldInput: {}, next: req.query.next || '/' });
});

app.post('/login', asyncHandler(async (req, res) => {
  const errors = validateLogin(req.body);
  let user = null;

  if (errors.length === 0) {
    user = await store.users.findByEmail(req.body.email);
    const passwordOk = user && await bcrypt.compare(req.body.password, user.passwordHash);
    if (!passwordOk) {
      // Deliberately vague - never reveal whether the email or the password was wrong.
      errors.push({ field: null, message: 'Incorrect email or password.' });
    }
  }

  if (errors.length > 0) {
    return res.status(400).render('login', {
      activePage: 'login',
      errors,
      oldInput: { email: req.body.email },
      next: req.body.next || '/'
    });
  }

  const token = signToken(user);
  setAuthCookie(res, token);
  res.redirect(req.body.next && req.body.next.startsWith('/') ? req.body.next : '/');
}));

app.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.redirect('/');
});

// ============================================================
// Lost & Found - page routes (Task 1/2/4)
// ============================================================
app.get('/lostfound', asyncHandler(async (req, res) => {
  const items = await store.lostFound.getAll();
  res.render('lostfound', {
    activePage: 'lostfound',
    items,
    errors: [],
    oldInput: {},
    success: req.query.success === '1'
  });
}));

app.post('/lostfound', requireAuth, asyncHandler(async (req, res) => {
  const errors = await validateLostFoundItem(req.body);

  if (errors.length > 0) {
    const items = await store.lostFound.getAll();
    return res.status(400).render('lostfound', {
      activePage: 'lostfound',
      items,
      errors,
      oldInput: req.body,
      success: false
    });
  }

  const { type, itemName, description, location, contact } = req.body;
  await store.lostFound.create({
    type,
    itemName: itemName.trim(),
    description: (description || '').trim(),
    location: location.trim(),
    contact: normalizeContact(contact),
    createdBy: req.user.id
  });
  cache.delete(LOSTFOUND_CACHE_KEY); // Task 8: invalidate so the API list isn't stale

  res.redirect('/lostfound?success=1');
}));

// No-JS fallback for Delete (Task 5). Requires login + ownership, same as
// the API route below.
app.post('/lostfound/delete/:id', requireAuth, asyncHandler(async (req, res) => {
  const item = await store.lostFound.getById(req.params.id);
  if (item && isOwner(item, req.user)) {
    await store.lostFound.delete(req.params.id);
    cache.delete(LOSTFOUND_CACHE_KEY); // Task 8
  }
  res.redirect('/lostfound');
}));

// ============================================================
// Events - page routes (Task 1/2/4)
// ============================================================
app.get('/events', asyncHandler(async (req, res) => {
  const events = await store.events.getAll();
  res.render('events', {
    activePage: 'events',
    events,
    errors: [],
    oldInput: {},
    success: req.query.success === '1'
  });
}));

app.post('/events', requireAuth, asyncHandler(async (req, res) => {
  const errors = validateEvent(req.body);

  if (errors.length > 0) {
    const events = await store.events.getAll();
    return res.status(400).render('events', {
      activePage: 'events',
      events,
      errors,
      oldInput: req.body,
      success: false
    });
  }

  const { title, date, location, description } = req.body;
  await store.events.create({
    title: title.trim(),
    date,
    location: location.trim(),
    description: (description || '').trim(),
    createdBy: req.user.id
  });
  cache.delete(EVENTS_CACHE_KEY); // Task 8: invalidate so the API list isn't stale

  res.redirect('/events?success=1');
}));

app.post('/events/delete/:id', requireAuth, asyncHandler(async (req, res) => {
  const ev = await store.events.getById(req.params.id);
  if (ev && isOwner(ev, req.user)) {
    await store.events.delete(req.params.id);
    cache.delete(EVENTS_CACHE_KEY); // Task 8
  }
  res.redirect('/events');
}));

// ============================================================
// Task 5/6: RESTful JSON API, now with authentication +
// ownership-based authorization
// ============================================================

// ---- /api/lostfound ----
app.get('/api/lostfound', cacheResponse(LOSTFOUND_CACHE_KEY, CACHE_TTL_MS), asyncHandler(async (req, res) => {
  res.json(await store.lostFound.getAll());
}));

app.get('/api/lostfound/:id', asyncHandler(async (req, res) => {
  const item = await store.lostFound.getById(req.params.id);
  if (!item) throw new AppError(404, 'Report not found.');
  res.json(item);
}));

app.post('/api/lostfound', requireAuth, asyncHandler(async (req, res) => {
  const errors = await validateLostFoundItem(req.body);
  if (errors.length > 0) return res.status(400).json({ errors });

  const { type, itemName, description, location, contact } = req.body;
  const newItem = await store.lostFound.create({
    type,
    itemName: itemName.trim(),
    description: (description || '').trim(),
    location: location.trim(),
    contact: normalizeContact(contact),
    createdBy: req.user.id
  });
  cache.delete(LOSTFOUND_CACHE_KEY); // Task 8

  res.status(201).json(newItem);
}));

app.put('/api/lostfound/:id', requireAuth, asyncHandler(async (req, res) => {
  const existing = await store.lostFound.getById(req.params.id);
  if (!existing) throw new AppError(404, 'Report not found.');
  if (!isOwner(existing, req.user)) throw new AppError(403, 'You can only edit reports you posted yourself.');

  const merged = {
    type: req.body.type || existing.type,
    itemName: req.body.itemName !== undefined ? req.body.itemName : existing.itemName,
    location: req.body.location !== undefined ? req.body.location : existing.location,
    contact: req.body.contact !== undefined ? req.body.contact : existing.contact,
    description: req.body.description !== undefined ? req.body.description : existing.description
  };

  const errors = await validateLostFoundItem(merged, req.params.id);
  if (errors.length > 0) return res.status(400).json({ errors });

  const updated = await store.lostFound.update(req.params.id, {
    type: merged.type,
    itemName: merged.itemName.trim(),
    location: merged.location.trim(),
    contact: normalizeContact(merged.contact),
    description: (merged.description || '').trim()
  });
  cache.delete(LOSTFOUND_CACHE_KEY); // Task 8

  res.json(updated);
}));

app.delete('/api/lostfound/:id', requireAuth, asyncHandler(async (req, res) => {
  const existing = await store.lostFound.getById(req.params.id);
  if (!existing) throw new AppError(404, 'Report not found.');
  if (!isOwner(existing, req.user)) throw new AppError(403, 'You can only delete reports you posted yourself.');

  await store.lostFound.delete(req.params.id);
  cache.delete(LOSTFOUND_CACHE_KEY); // Task 8
  res.status(204).end();
}));

// ---- /api/events ----
app.get('/api/events', cacheResponse(EVENTS_CACHE_KEY, CACHE_TTL_MS), asyncHandler(async (req, res) => {
  res.json(await store.events.getAll());
}));

app.get('/api/events/:id', asyncHandler(async (req, res) => {
  const ev = await store.events.getById(req.params.id);
  if (!ev) throw new AppError(404, 'Event not found.');
  res.json(ev);
}));

app.post('/api/events', requireAuth, asyncHandler(async (req, res) => {
  const errors = validateEvent(req.body);
  if (errors.length > 0) return res.status(400).json({ errors });

  const { title, date, location, description } = req.body;
  const newEvent = await store.events.create({
    title: title.trim(),
    date,
    location: location.trim(),
    description: (description || '').trim(),
    createdBy: req.user.id
  });
  cache.delete(EVENTS_CACHE_KEY); // Task 8

  res.status(201).json(newEvent);
}));

app.put('/api/events/:id', requireAuth, asyncHandler(async (req, res) => {
  const existing = await store.events.getById(req.params.id);
  if (!existing) throw new AppError(404, 'Event not found.');
  if (!isOwner(existing, req.user)) throw new AppError(403, 'You can only edit events you posted yourself.');

  const merged = {
    title: req.body.title !== undefined ? req.body.title : existing.title,
    date: req.body.date !== undefined ? req.body.date : existing.date,
    location: req.body.location !== undefined ? req.body.location : existing.location,
    description: req.body.description !== undefined ? req.body.description : existing.description
  };

  const errors = validateEvent(merged);
  if (errors.length > 0) return res.status(400).json({ errors });

  const updated = await store.events.update(req.params.id, {
    title: merged.title.trim(),
    date: merged.date,
    location: merged.location.trim(),
    description: (merged.description || '').trim()
  });
  cache.delete(EVENTS_CACHE_KEY); // Task 8

  res.json(updated);
}));

app.delete('/api/events/:id', requireAuth, asyncHandler(async (req, res) => {
  const existing = await store.events.getById(req.params.id);
  if (!existing) throw new AppError(404, 'Event not found.');
  if (!isOwner(existing, req.user)) throw new AppError(403, 'You can only delete events you posted yourself.');

  await store.events.delete(req.params.id);
  cache.delete(EVENTS_CACHE_KEY); // Task 8
  res.status(204).end();
}));

// ---------- 404 - catch-all for any route not defined above ----------
app.use((req, res) => {
  res.status(404).render('404', { activePage: '' });
});

// ============================================================
// Task 7: Centralized error handler
// Every asyncHandler-wrapped route forwards errors here instead of
// crashing the process or leaking a stack trace to the client. Errors
// are logged server-side only.
// ============================================================
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;

  // Only genuinely unexpected (5xx) errors get logged as errors - expected
  // client-side failures (401/403/404/400) are normal traffic, not bugs.
  if (status >= 500) {
    console.error('Server error:', err);
  } else {
    console.warn(`Request failed (${status}): ${err.message}`);
  }

  const message = err.expose ? err.message : 'Something went wrong on our end. Please try again.';

  const wantsJson = req.originalUrl.startsWith('/api/') ||
    req.get('Accept') === 'application/json' ||
    req.xhr;

  if (wantsJson) {
    return res.status(status).json({ errors: [{ field: null, message }] });
  }

  res.status(status).render('error', { activePage: '', status, message });
});

// ---------- Start Server ----------
(async () => {
  await connectDB();
  await store.seedIfEmpty();
  startScheduler(EVENTS_CACHE_KEY); // Task 8: recurring background cleanup job

  app.listen(PORT, () => {
    console.log(`CampusConnect server running at http://localhost:${PORT}`);
  });
})();
