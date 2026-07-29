# CampusConnect — Student Community Portal

Built for the **Cognifyz Full Stack Development Internship**.

This is a single, continuously-evolving project — each internship task adds new
features on top of the same codebase rather than starting a fresh mini-project
each time. Current progress: **Task 1 ✅ Task 2 ✅ Task 3 ✅ Task 4 ✅ Task 5 ✅ Task 6 ✅ Task 7 ✅ Task 8 ✅**

---

## ✅ Task 1: HTML Structure and Basic Server Interaction

> Objective: Introduce the concept of server-side rendering and basic form submissions.

| Step | Where it's implemented |
|---|---|
| 1. HTML structure with forms for user input | `views/lostfound.ejs`, `views/events.ejs` |
| 2. Simple Node.js server using Express | `server.js` |
| 3. Server-side endpoints to handle form submissions | `POST /lostfound`, `POST /events` in `server.js` |
| 4. Server-side rendering (EJS) to dynamically generate HTML | All `.ejs` views, rendered with live data from `server.js` |

## ✅ Task 2: Inline Styles, Basic Interaction, and Server-Side Validation

> Objective: Expand inline styles and introduce server-side validation for form submissions.

| Step | Where it's implemented |
|---|---|
| 1. Extend HTML with more complex forms and interactions | Error-summary blocks, per-field error spans, re-populated inputs in `lostfound.ejs` / `events.ejs` |
| 2. Client-side JavaScript validation | `public/validation.js` — checks required fields, min length, email/phone format, and future-dated events before the form ever reaches the server |
| 3. Server-side validation | `validateLostFoundItem()` and `validateEvent()` in `server.js` — re-checks everything independently, because client-side JS can always be bypassed |
| 4. Store validated data in temporary server-side storage | In-memory arrays `lostFoundItems` and `events` in `server.js` (unchanged from Task 1, now only accept validated data) |

**How validation works together:**
1. The browser runs `validation.js` on submit. If a field fails, submission is blocked and an inline error shows immediately — no round trip to the server.
2. If client-side JS is disabled (or bypassed), the request still reaches Express. `server.js` re-validates every field with the same rules.
3. If server validation fails, the page re-renders with **HTTP 400**, a red error summary box, per-field messages, and the user's previously-typed values restored (so nothing needs to be retyped).
4. Only fully-valid data is pushed into the in-memory arrays.

**Task 2 refinements:**
- **Description length checks** — optional field, but if filled must be 10–500 characters (both client and server side).
- **Contact normalization** — values are trimmed, and email addresses are lowercased before storage (`Test@Test.COM` → `test@test.com`) for consistency, since email is case-insensitive.
- **Success messages** — after a valid submission, the page redirects with `?success=1` and shows a green "✅ Item submitted successfully." / "✅ Event created successfully." banner.

---

## ✅ Task 3: Advanced CSS Styling and Responsive Design

> Objective: Enhance CSS styling and make the webpage fully responsive.

| Step | Where it's implemented |
|---|---|
| 1. More complex layout with multiple sections | Hero band + stats strip + module grid on the home page (`index.ejs`); subhero + two-column form/list layout on the module pages |
| 2. Advanced CSS (transitions, animations) | `public/style.css` — card hover lift/rotate-straighten transitions, staggered fade-in-up on page load, underline-grow nav links, button press states. All wrapped in a `prefers-reduced-motion` guard |
| 3. CSS framework (Bootstrap) for responsive UI | Bootstrap 5 (via CDN, `views/partials/head.ejs`) provides the grid (`row`/`col-*`) and the collapsible mobile navbar; our own CSS supplies all the visual identity on top |

**Design direction — "campus noticeboard," not a generic template:**
- **Palette:** a deep chalkboard-green hero/nav band (`--board`), a cool paper-white body (`--paper`, not a warm cream), campus-gold pins and accents (`--gold`), with rust/pine used for lost/found tags.
- **Type:** Fraunces (display headlines), Inter (body text), IBM Plex Mono (location/date "stamps" and the eyebrow labels) — three roles, not one font doing everything.
- **Signature element:** the *pinned note* card — every module tile and every listed report/event sits in a card with a small gold pin, a slight hand-pinned rotation, and a hover animation that lifts it and straightens it out. This repeats consistently across the home page and both module pages, so it reads as one designed system rather than three separate pages.
- **Responsive behavior:** module grid on the home page is 1 → 2 → 4 columns (phone → tablet → desktop); the Lost & Found / Events pages switch from a stacked layout on mobile to a form-beside-list two-column layout on large screens; the navbar collapses into a hamburger menu below the `md` breakpoint.

**Why Bootstrap + custom CSS, not one or the other:** Bootstrap's grid classes (`row`, `col-12 col-sm-6 col-lg-3`, etc.) and navbar-collapse behavior handle the responsive *mechanics* reliably across breakpoints. All visual identity (colors, type, the pinned-note motif, motion) is layered on with our own classes so the site doesn't look like default Bootstrap.

**Small polish added alongside Task 3/4:** a generated favicon matching the pin motif, extra mobile spacing at small breakpoints, a ripple animation on primary buttons, and a custom 404 page.

---

## ✅ Task 4: Complex Form Validation and Dynamic DOM Manipulation

> Objective: Extend form validation and implement dynamic updates to the DOM.

| Step | Where it's implemented |
|---|---|
| 1. More complex validation rules | `isDuplicateLostFoundReport()` in `server.js` blocks an identical open report (same status + item name + location); `validateEvent()` caps event dates to within the next 2 years, on top of the existing "not in the past" check |
| 2. Dynamic DOM updates from user interaction | `public/app.js` — live search + status filter on the Lost & Found / Events lists, applied instantly via `classList.toggle('is-hidden')` as the person types, with no server round trip |
| 3. Client-side routing | `public/app.js` — a lightweight router intercepts clicks on internal links, fetches the target page, swaps just the `#app-content` region, and updates the URL via `history.pushState` — no full page reload between Home / Lost & Found / Events |

**How the client-side router works:**
- Every page wraps its hero + main content in `<div id="app-content" data-page="...">`. The navbar and footer stay outside that div, since they're identical on every page.
- Clicking an internal link fetches the target page's HTML, extracts its `#app-content`, and swaps it in with a short fade — the navbar's active link and the `<title>` update to match.
- Browser back/forward (`popstate`) is handled the same way, so history works correctly.
- **Nothing is JS-only:** if `app.js` fails to load, or JavaScript is disabled, links are just normal `<a href>` elements — the browser does a full navigation exactly like Task 1–3, and every route still works because the server still fully renders each page. The router is a progressive enhancement layered on top, not a replacement.

**Why event delegation matters here:** `validation.js` and `app.js` attach their listeners to `document` once, rather than to individual form/button elements. Since the router replaces the DOM inside `#app-content` on every navigation, any listener bound directly to an element would go stale the moment that element was replaced. Delegated listeners keep working no matter how many times the content underneath them changes.

---

## ✅ Task 5: API Integration and Front-End Interaction

> Objective: Introduce server-client communication through a RESTful API.

| Step | Where it's implemented |
|---|---|
| 1. RESTful API endpoints for CRUD | `server.js` — full `GET / GET:id / POST / PUT:id / DELETE:id` for both `/api/lostfound` and `/api/events` |
| 2. Front-end interface that talks to the API | `public/app.js` — "Edit" and "Delete" on every card now call the API directly with `fetch()` instead of a full-page form POST |
| 3. Fetch and display API data on the front end | Successful edits and deletes update the DOM in place from the API's JSON response — no page reload, no re-render from the server |

**API reference:**

| Method | Endpoint | Description | Success | Failure |
|---|---|---|---|---|
| GET | `/api/lostfound` | List all reports | `200` + array | — |
| GET | `/api/lostfound/:id` | Get one report | `200` + object | `404` |
| POST | `/api/lostfound` | Create a report | `201` + object | `400` + `{errors:[...]}` |
| PUT | `/api/lostfound/:id` | Update a report | `200` + object | `400` / `404` |
| DELETE | `/api/lostfound/:id` | Delete a report | `204` | `404` |
| GET / POST / PUT / DELETE | `/api/events` (`/:id`) | Same shape, for events | — | — |

The API reuses the exact same `validateLostFoundItem()` / `validateEvent()` functions as the HTML forms, so a bad `PUT` request gets the identical error messages a bad form submission would — there's only one source of truth for what "valid" means.

**Create vs. Edit/Delete — a deliberate split:**
- **Create** still goes through the classic HTML form (`POST /lostfound`, `POST /events`). That keeps Task 1/2's full-page validation UX (error summary, restored input, success banner) intact.
- **Edit and Delete** go through the REST API via `fetch()`. Clicking "Edit" builds a small form in place (from a per-module field config in `app.js`) pre-filled from the card's `data-*` attributes, `PUT`s the changes, and updates the card's text directly from the response — no reload. Clicking "Delete" sends a `DELETE` request and fades the card out of the DOM on success.
- **No-JS fallback:** every card still has a real `<form method="POST" action="/lostfound/delete/:id">` behind the Delete button. If `app.js` never loads, the button just submits that form normally and the server-side route (Task 1) handles it — the API layer is additive, not a replacement for the working server-rendered app.

---

## ✅ Task 6: Database Integration and User Authentication

> Objective: Integrate a database and implement user authentication for secure data handling.

| Step | Where it's implemented |
|---|---|
| 1. Integrate a database (MongoDB) | `db.js` (connection) + `models/*.js` (Mongoose schemas) + `store.js` (single data-access layer every route goes through) |
| 2. User authentication | `middleware/auth.js` (JWT sign/verify, httpOnly cookie) + `views/register.ejs` / `views/login.ejs` + bcrypt password hashing |
| 3. Secure API endpoints with authorization checks | `requireAuth` middleware (must be logged in) + `isOwner()` ownership check (must be *your* report/event) on every Edit/Delete route, both the classic form routes and the REST API |

**How the database layer works:**
- `store.js` is the *only* place that touches data. Every route calls `store.lostFound.*`, `store.events.*`, or `store.users.*` — never a raw array or a raw Mongoose model directly.
- Underneath, `store.js` checks `isDbConnected()` (from `db.js`) and either runs real Mongoose queries, or falls back to the same in-memory arrays used in Tasks 1–5. Either way, callers get back plain objects with a string `id` — the rest of the app doesn't know or care which backend is active.
- **The in-memory fallback is a convenience, not the real answer to this task.** It exists so the app still runs out of the box (e.g. for quick local testing) even without MongoDB installed. The actual Task 6 deliverable is the Mongoose integration in `db.js` / `models/`. See "How to connect a real database" below to test it properly.

**Authentication:**
- Passwords are hashed with `bcryptjs` (10 salt rounds) — the raw password is never stored, only the hash.
- On successful register/login, a JWT is signed (`jsonwebtoken`) containing the user's id/name/email, and set as an **httpOnly** cookie (`cc_token`) — not readable from client-side JS, which blocks the most common way a stolen XSS payload could steal a session token.
- `attachUser` middleware runs on every request and softly attaches `req.user` (and `res.locals.currentUser`, available in every view) if a valid token is present — it never blocks the request.
- `requireAuth` middleware hard-blocks routes that need a logged-in user: redirects HTML requests to `/login`, returns a `401` JSON error for API requests.
- A **password-strength rule** is enforced server-side (min 8 characters, at least one letter and one number) — this is the "more complex validation rule" example from the original Task 2 brief, finally implemented now that the app actually has passwords. A live client-side strength meter (weak/medium/strong) gives instant visual feedback, purely cosmetic — the server-side rule is what's actually enforced.

**Authorization:**
- Only logged-in users can create a report/event (`requireAuth` on `POST /lostfound`, `POST /events`, and their `/api/*` equivalents).
- Only the **original poster** can edit or delete their own report/event — `isOwner()` compares the resource's `createdBy` to the logged-in user's id. Someone else's card simply has no Edit/Delete buttons rendered, and the API independently rejects the request with `403` even if someone tried to call it directly.
- Seed/demo data (created before authentication existed) has `createdBy: null` and is intentionally **read-only** — nobody can edit or delete it through the UI or API. This keeps the demo content stable across restarts.

**How to connect a real database (to test Task 6 properly):**
1. **Option A — local MongoDB:** install MongoDB Community Server, make sure `mongod` is running, and just start the app — it connects to `mongodb://127.0.0.1:27017/campusconnect` by default.
2. **Option B — free hosted database:** create a free cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas), copy its connection string, then:
   ```
   cp .env.example .env
   ```
   and paste the connection string into `MONGODB_URI` in `.env`.
3. Restart the app. The console will print `✅ Connected to MongoDB (...)` instead of the fallback warning — from then on, everything (users, reports, events) persists in real MongoDB collections, including across server restarts.

**⚠️ Testing disclosure:** the sandbox this project was built in has no network access to a real MongoDB server, so the Mongoose integration itself could not be run end-to-end during development — only the in-memory fallback path was live-tested here. The Mongoose code follows the standard, well-documented patterns (schemas, `findById`, `findByIdAndUpdate`, etc.) and was checked for syntax/logic correctness, but you should run it against a real database yourself (2 minutes with either option above) before considering Task 6 fully verified.

---

## ✅ Task 7: Advanced API Usage and External API Integration

> Objective: Explore advanced API concepts and integrate external APIs.

| Step | Where it's implemented |
|---|---|
| 1. Investigate OAuth for secure API authentication | See "JWT vs. OAuth" below |
| 2. Integrate an external API | `public/app.js` — a live weather forecast for each event, fetched from [Open-Meteo](https://open-meteo.com) |
| 3. Rate limiting + error handling | `express-rate-limit` on auth + API routes; centralized error-handling middleware in `server.js` |

**JWT vs. OAuth (investigated, not implemented):** this app uses JWT with our own email/password login — the server itself issues and verifies tokens. OAuth is a different model: a third party (Google, GitHub, etc.) authenticates the user and hands the app a token proving who they are, so the app never sees or stores a password at all. For a project like this, JWT is simpler to reason about and doesn't require registering the app with an external provider or managing client secrets. If "Sign in with Google" were added later, the natural approach is [Passport.js](http://www.passportjs.org/) with its `passport-google-oauth20` strategy sitting alongside (not replacing) the existing JWT session — a real implementation needs real OAuth client credentials from Google's developer console, which is why it isn't wired up here, but the architecture (issue our own JWT once the OAuth handshake completes) would slot in cleanly next to `middleware/auth.js`.

**External API — live weather for events:** every event card has a "🌤️ Check weather" button. Clicking it:
1. Geocodes the event's location text via Open-Meteo's free geocoding API (no key required)
2. Fetches a 16-day forecast for those coordinates
3. Finds the entry matching the event's date and displays the conditions + temperature range, or a friendly message if the date falls outside the 16-day forecast window

This runs entirely in the browser (`public/app.js`) — no server involvement, no API key to manage, nothing to configure.

**⚠️ Testing disclosure:** the sandbox this was built in also has no outbound network access to `open-meteo.com`, so the live weather calls could not be executed during development. The request URLs and response shape were verified against Open-Meteo's current published documentation, and the code is defensive (timeouts via `fetch`'s natural rejection, try/catch equivalents via `.catch()`, and a friendly fallback message for every failure mode I could anticipate — location not found, date out of range, network failure). You should click the button yourself once running locally to confirm it against the live API.

**Rate limiting:** `/login` and `/register` allow 30 requests per 15 minutes per IP (slows down brute-force attempts without locking out a real person retrying a typo); everything under `/api/` allows 300 per 15 minutes. Both return a `429` with a clear JSON/rendered message once exceeded, plus standard `RateLimit-*` response headers.

**Centralized error handling:** every route that touches the database is wrapped in `asyncHandler` (`utils/helpers.js`), so a thrown error or rejected promise is forwarded to Express's error-handling middleware instead of crashing the process. That middleware logs full details server-side only (`console.error` for real 5xx bugs, a quieter `console.warn` for expected 4xx cases like "wrong password" or "not your post"), and sends the client a clean JSON error (for `/api/*`) or a rendered `error.ejs` page (everywhere else) — never a raw stack trace.

---

## ✅ Task 8: Advanced Server-Side Functionality

> Objective: Implement advanced server-side features for a robust application.

| Step | Where it's implemented |
|---|---|
| 1. Middleware for request processing | `middleware/logger.js` — logs method, path, status code, and response time for every request, with a short request id for tracing |
| 2. Background job/task processing | `jobs/queue.js` (in-process job queue) + `jobs/handlers.js` (the actual jobs) + `jobs/scheduler.js` (a recurring cleanup task) |
| 3. Server-side caching | `utils/cache.js` (TTL cache) + `middleware/cache.js` (Express caching middleware with a visible `X-Cache` header), applied to both `GET /api/*` list endpoints |

**Request logging:** every request gets a short 8-character id (`req.id`) and a log line like:
```
[2026-07-29T09:22:40.796Z] [bbe2920b] POST /register 302 114.2ms
```
The id makes it possible to correlate a request's log line with anything else it triggered (e.g. an error, or a background job it queued).

**Server-side caching:** `GET /api/lostfound` and `GET /api/events` are cached for 30 seconds. Every response carries an `X-Cache: HIT` or `X-Cache: MISS` header so the behavior is directly observable:
```
curl -i http://localhost:3000/api/lostfound   # X-Cache: MISS (first time)
curl -i http://localhost:3000/api/lostfound   # X-Cache: HIT  (served from cache)
```
**Invalidation is explicit, not time-based guessing:** every route that creates, edits, or deletes a report or event — both the classic form routes and the REST API — calls `cache.delete(...)` on the relevant key right after the write succeeds. So the very next `GET` after any change is guaranteed a fresh `MISS`, not stale data waiting out a TTL. The 30s TTL is just a safety net in case an invalidation call were ever missed, not the primary mechanism.

**Background job queue:** registering a new account enqueues a `welcomeNotification` job (`jobs/handlers.js`) that simulates sending a welcome email with a 500ms delay. Critically, **the registration request doesn't wait for it** — the browser gets redirected immediately, and the job runs afterward, on its own; you can see this in the server log, where the `POST /register 302` line appears well before the `📧 Welcome notification "sent"` line that follows it.

**Recurring scheduled task:** every hour (configurable via `EVENT_CLEANUP_INTERVAL_MS` in `.env`), `jobs/scheduler.js` checks for events whose date has already passed and removes them, keeping the Events list from accumulating stale entries indefinitely — and invalidates the events cache if it actually removed anything, so the list doesn't keep serving a response that still shows an event that no longer exists.

**Why in-process, not Redis/Bull:** the same sandbox limitation as Task 6/7 applies — no outbound network access to a real Redis instance here. Both the cache and the job queue were deliberately written with an interface (`get`/`set`/`delete` for the cache, `enqueue`/`registerHandler` for the queue) that maps closely onto Redis and Bull/BullMQ's actual APIs, specifically so that swapping either one in for real multi-instance production use wouldn't require changing any of the calling code in `server.js` — only the two small files in `utils/cache.js` / `jobs/queue.js` themselves.

**⚠️ Testing disclosure:** I fully tested the logging middleware, the cache HIT/MISS/invalidation cycle, the background job queue (including confirming the welcome job runs asynchronously after the response is sent), and the scheduled cleanup logic (verified directly, since real event dates can't be in the past through the actual validated routes — the cleanup function was exercised with an injected past-dated record and correctly removed it, and the actual recurring `setInterval` scheduler was verified to fire and call it). What I could **not** test here is a real Redis-backed version of either system, since that would need outbound network access this sandbox doesn't have.

---

## Project structure
```
CampusConnect/
├── server.js                Express app, page routes, REST API, auth routes, error handling
├── db.js                     MongoDB connection (with in-memory fallback)
├── store.js                  Single data-access layer - all routes go through this
├── models/
│   ├── User.js                Mongoose schema: name, email, password hash
│   ├── LostFoundItem.js       Mongoose schema: report fields + createdBy
│   └── Event.js               Mongoose schema: event fields + createdBy
├── middleware/
│   ├── auth.js                 JWT sign/verify, httpOnly cookie, attachUser + requireAuth
│   ├── logger.js                Request logging middleware (Task 8)
│   └── cache.js                 Express response-caching middleware with X-Cache header (Task 8)
├── jobs/
│   ├── queue.js                 In-process background job queue (Task 8)
│   ├── handlers.js               Registers actual job handlers (e.g. welcome notification)
│   └── scheduler.js              Recurring task: archives past events (Task 8)
├── utils/
│   ├── authValidators.js      Register/login validation incl. password strength
│   ├── helpers.js              asyncHandler wrapper + AppError + isOwner check
│   └── cache.js                 Simple in-memory TTL cache (Task 8)
├── views/
│   ├── partials/
│   │   ├── head.ejs            Shared <head>: meta, favicon, Bootstrap 5 CDN, Google Fonts, stylesheet
│   │   └── navbar.ejs          Bootstrap collapsible navbar; shows login state
│   ├── index.ejs               Home page: hero band, stats strip, module grid
│   ├── lostfound.ejs           Lost & Found: two-column form + live list, search/filter, inline edit
│   ├── events.ejs              Events: two-column form + live list, search, inline edit, weather check
│   ├── register.ejs            Registration page with password-strength meter
│   ├── login.ejs               Login page
│   ├── error.ejs               Generic error page (centralized error handler)
│   └── 404.ejs                 Custom not-found page
├── public/
│   ├── style.css                Full design system: tokens, cards, motion, forms, auth UI, weather UI
│   ├── validation.js            Delegated client-side form validation (survives SPA navigation)
│   ├── app.js                   Search/filter, router, API-powered edit/delete, password meter, weather
│   └── favicon.ico              Generated icon matching the pin motif
├── .env.example               Documents required environment variables (copy to .env)
├── .gitignore                 Excludes node_modules/, .env, logs
├── package.json
├── package-lock.json
└── README.md
```

> **Note:** `node_modules/` is intentionally **not included** in this submission/zip.
> Run `npm install` after downloading — it will be rebuilt automatically from
> `package.json` / `package-lock.json` in seconds. Bootstrap and the Google Fonts
> are loaded from a CDN in the browser, so no extra npm packages are needed for
> the styling itself. See the Task 6 section above for connecting a real database.

---

## How to run it

1. **Install Node.js** (v18+ recommended): https://nodejs.org

2. **Install dependencies** — in the `CampusConnect` folder, run:
   ```
   npm install
   ```

3. **(Optional but recommended) Connect a real database** — copy `.env.example` to `.env` and either leave `MONGODB_URI` pointing at a local MongoDB install, or paste in a free MongoDB Atlas connection string. If you skip this, the app still runs using a temporary in-memory store — see the Task 6 section above.

4. **Start the server:**
   ```
   npm start
   ```

5. **Open your browser** at:
   ```
   http://localhost:3000
   ```

### Try the authentication (Task 6)
- Browsing and searching Lost & Found / Events works without an account.
- Click **Register** to create an account — watch the password-strength meter update as you type.
- Once logged in, the create forms appear and you can post reports/events.
- Log in as a second user (or open an incognito window) — you'll see everyone's posts, but Edit/Delete only appear on posts *you* created.
- Try calling `/api/lostfound/:id` with `PUT` or `DELETE` via curl without being logged in — you'll get a `401`; try it as the wrong user — you'll get a `403`.

### Try the validation
- Go to **Lost & Found** or **Events** and hit "Submit"/"Post" with empty fields — you'll see instant inline errors (client-side).
- Try an invalid email like `notanemail` in the Contact field, or a past date for an event — same result.
- Try posting the exact same item name + location twice — you'll get a "duplicate report" error (Task 4).
- Disable JavaScript in your browser and submit invalid data anyway — the server will catch it and show the same errors after a page reload, proving the server-side check works independently.

### Try the dynamic features (Task 4 & 5)
- Type in the search box on Lost & Found or Events — the list filters instantly with no page reload.
- Use the Lost/Found filter buttons alongside the search box — they combine.
- Click between Home / Lost & Found / Events using the navbar — notice there's no full-page flash; that's the client-side router.
- Click **Edit** on any card — it turns into an inline form. Save it and watch the card update immediately (no reload) via a `PUT` to `/api/lostfound/:id` or `/api/events/:id`.
- Click **Delete** — the card fades out immediately via a `DELETE` call to the API.
- Try the API directly: `curl http://localhost:3000/api/lostfound` or `curl -X POST http://localhost:3000/api/events -H "Content-Type: application/json" -d '{"title":"Test","date":"2027-01-01","location":"Hall"}'`

### Try the external API + resilience features (Task 7)
- On the Events page, click **🌤️ Check weather** on any event card — it fetches a live forecast for that event's location and date from Open-Meteo, right in the browser.
- Log out and rapidly submit the login form with a wrong password 30+ times in a row — you'll eventually get a "Too many attempts" `429` response (rate limiting).
- Try `PUT`/`DELETE` on an `/api/*` resource as the wrong user, or logged out entirely — you'll get a clean `403`/`401` JSON error, not a stack trace.

### Try the server-side features (Task 8)
- Watch the terminal running `npm start` — every request gets logged with a timestamp, request id, status code, and response time.
- Run `curl -i http://localhost:3000/api/lostfound` twice in a row — the first response has `X-Cache: MISS`, the second has `X-Cache: HIT`. Create or edit anything, then check again — it's back to `MISS`.
- Register a new account and watch the terminal: the redirect happens immediately, but the `📧 Welcome notification "sent"` log line appears about half a second later — proof the job ran in the background, not as part of the request.
- To see the scheduled cleanup job run quickly instead of waiting an hour, set `EVENT_CLEANUP_INTERVAL_MS=10000` in `.env` before starting the server.

---

## Screenshots

*(Add your own screenshots here after running the app locally — this keeps the repo lightweight and lets you show your actual local run.)*

| Page | Screenshot |
|---|---|
| Home page | `screenshots/home.png` |
| Lost & Found (with data) | `screenshots/lostfound.png` |
| Lost & Found (validation errors) | `screenshots/lostfound-errors.png` |
| Lost & Found (inline edit open) | `screenshots/lostfound-edit.png` |
| Events (with data) | `screenshots/events.png` |
| Events (validation errors) | `screenshots/events-errors.png` |
| Register page | `screenshots/register.png` |
| Login page | `screenshots/login.png` |

To add them: create a `screenshots/` folder in the project root, drop your `.png` files in with the names above, and they'll display automatically if viewing this README on GitHub.

---

## Roadmap (how this project will keep evolving)

- **✅ Task 1:** Express + EJS foundation, basic forms, server rendering
- **✅ Task 2:** Client + server-side validation, error messaging, temp storage
- **✅ Task 3:** Bootstrap-powered responsive grid + navbar, custom "campus noticeboard" visual design, transitions/animations
- **✅ Task 4:** Complex validation rules (duplicate detection, date range), live search/filter, lightweight client-side routing
- **✅ Task 5:** Full RESTful JSON API for both resources, with Edit/Delete wired to it from the front end via `fetch()`
- **✅ Task 6:** MongoDB persistence via Mongoose (with in-memory fallback), JWT authentication, ownership-based authorization
- **✅ Task 7:** Live external API integration (weather), rate limiting, centralized error handling, OAuth investigated in README
- **✅ Task 8:** Request logging middleware, server-side response caching with invalidation, in-process background job queue + recurring scheduled cleanup task

All 8 tasks are now complete. 🎉

**Planned final feature set:**
🏠 Home · 🔍 Lost & Found · 📅 Events · 🤝 Skill Exchange · 📚 Study Resources ·
📢 Announcements · 👤 Login/Register · 🗄 MongoDB · 🔐 JWT Auth · 🌐 REST API ·
📱 Responsive UI · ⚡ Dynamic JS features

---

## Author
Built as part of the Cognifyz Technologies Full Stack Development Internship.
