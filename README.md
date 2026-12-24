# FITTRACK — Fitness Tracker (MERN)

**TRAIN • TRACK • TRANSFORM**

A production-ready full-stack fitness tracker built with the MERN stack. Dark luxury gym aesthetic, gold accents, glassmorphism cards, full auth, and a complete training/nutrition/progress system.

![Stack](https://img.shields.io/badge/MongoDB-Express-React-Node-0B0B0D?style=flat-square&labelColor=0B0B0D&color=D4A359)
[![GitHub](https://img.shields.io/badge/GitHub-muneeb621%2FFitness--Tracker--MERN-0B0B0D?style=flat-square&logo=github&labelColor=0B0B0D&color=D4A359)](https://github.com/muneeb621/Fitness-Tracker-MERN)

**Repository:** [github.com/muneeb621/Fitness-Tracker-MERN](https://github.com/muneeb621/Fitness-Tracker-MERN)

## Table of contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Production build](#production-build)
- [API reference](#api-reference)
- [Test suite](#test-suite)
- [Design system](#design-system)

---

## Features

- **Dashboard** — greeting, weekly training volume chart, streak tracking, today's calories/macros, recent sessions, quick actions.
- **Workouts** — log strength, cardio, HIIT, yoga, mobility and sports sessions with duration, calories, intensity, tags, notes and per-exercise sets/reps/weight. Search, tag/type filters, edit, delete. Per-exercise history charts live on the Achievements page.
- **Routines** — save reusable workout templates and log them in one click.
- **Nutrition** — daily calorie ring, protein/carb/fat progress, meals grouped by breakfast/lunch/dinner/snacks, 7-day intake trend, searchable/filterable meal history, full CRUD.
- **Progress** — weight/body-fat/measurement check-ins plus performance metrics (resting HR, VO₂ max, 5K time, bench/squat/deadlift), smoothed weight trend chart, change since start, full history.
- **Reminders** — scheduled prompts with repeat days, type, enable/disable toggle.
- **Notifications** — in-app bell with unread count, mark one/all read, deep links.
- **Support** — FAQ, support tickets, threaded replies, ticket status and closing.
- **Settings** — profile + avatar upload, daily goals, dark/light theme, units, notification preferences, password change, privacy & data controls.
- **Auth** — unique username + email login, JWT bearer tokens, bcrypt-hashed passwords, email OTP verification, protected routes, rate-limited login.
- **Community** — username/name user search, public athlete profiles, follow/unfollow system, forum/Q&A board.
- **Reports** — monthly fitness & nutrition reports in Excel, CSV, and PDF formats.

### Documentation

- [User guide](docs/USER_GUIDE.md) — step-by-step walkthrough of every feature.
- [Demo video script](docs/DEMO_SCRIPT.md) — shot list for recording the project walkthrough.
- [Project summary](project-summary.md) — architecture, models and implementation notes.
- [Production deployment guide](DEPLOYMENT_GUIDE.md) — deploy frontend to Vercel, backend to Railway, database on MongoDB Atlas.

---

## Screenshots

| Landing / brand preview | Dashboard preview |
| --- | --- |
| ![FITTRACK landing preview](assets/hero.jpg) | ![FITTRACK dashboard preview](assets/dashboard.jpg) |

> The images above are design previews included with the project. Fresh in-app screenshots can be added to `docs/screenshots/` and linked here.

**Additional screenshots (placeholders):**

| Screen | Placeholder |
| --- | --- |
| Login / Register | `docs/screenshots/auth.png` |
| Workouts | `docs/screenshots/workouts.png` |
| Nutrition | `docs/screenshots/nutrition.png` |
| Progress | `docs/screenshots/progress.png` |
| Community | `docs/screenshots/community.png` |
| Reports | `docs/screenshots/reports.png` |

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router, Tailwind CSS, Axios, Lucide icons |
| Backend | Node.js, Express, MongoDB, Mongoose, JWT, bcryptjs, Multer |
| Styling | Custom design system on Tailwind — Oswald + Inter, gold `#D4A359 → #B8863B` |
| Charts | Hand-built SVG/CSS components (no chart library) |
| Reporting | xlsx (SheetJS), jspdf, jspdf-autotable |
| Notifications | In-app bell polled every 60 seconds (no Socket.io) |

---

## Architecture

### Frontend

A single-page React application (React 18 + Vite + React Router) with Tailwind CSS and a custom dark/gold design system. Axios talks to the REST API; during development Vite proxies `/api` and `/uploads` to the backend on port 3000. The production build (`frontend/dist`) is served directly by Express.

### Backend

A Node.js/Express REST API split into `routes/`, `controllers/`, `models/`, `middleware/`, and `utils/`. It handles JWT authentication, bcrypt password hashing, email OTP verification, file uploads (Multer), scheduled reminders, automated JSON backups, logging, and report generation.

### Database

MongoDB accessed through Mongoose. Configure the connection with `MONGO_URI` in `backend/.env` — either a local instance (`mongodb://127.0.0.1:27017/fittrack`) or a MongoDB Atlas connection string. Main collections: `users`, `workouts`, `workoutroutines`, `nutritions`, `progresses`, `waterlogs`, `notifications`, `reminders`, `forumposts`, and `supporttickets`.

---

## Project structure

```text
Fitness Tracker/
├── backend/
│   ├── config/          # db.js
│   ├── controllers/     # auth, workout, routine, nutrition, progress, water,
│   │                    # achievement, notification, reminder, support
│   ├── middleware/      # auth, error, upload
│   ├── models/          # User, Workout, WorkoutRoutine, Nutrition, Progress, WaterLog,
│   │                    # Notification, Reminder, ForumPost, SupportTicket
│   ├── routes/          # REST routes for every resource + community, gdpr, reports
│   ├── seed/            # seedData.js — demo account + realistic 30-day history
│   ├── utils/           # asyncHandler, generateToken, notify, backup, logger
│   ├── backups/         # automated export backups (created at runtime)
│   ├── logs/            # access.log / app.log / error.log (created at runtime)
│   ├── uploads/         # profile images (created at runtime)
│   ├── tests/           # Jest + supertest API tests
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/         # axios client + error helper
│   │   ├── components/  # Logo, Modal, charts, rings, cards, empty states
│   │   ├── context/     # AuthContext, ToastContext
│   │   ├── layouts/     # AppLayout (sidebar + topbar + notifications)
│   │   ├── pages/       # Landing, Login, Register, Dashboard, Workouts, Routines,
│   │   │                # Nutrition, Progress, Reminders, Support, Settings,
│   │   │                # Community, Profile, Reports
│   │   ├── utils/       # dates, constants, units
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.js   # /api + /uploads proxy → :5000
│   └── package.json
├── docs/                # user guide + demo video script
└── README.md
```

---

## Getting started

### Prerequisites

- Node.js 18+ (tested on Node 24)
- MongoDB running locally (or a MongoDB Atlas connection string)

### 1. Backend

```bash
cd backend
npm install
```

Create `backend/.env` from the example and set your values:

```env
PORT=3000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/fittrack
JWT_SECRET=replace-with-a-long-random-string
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# Email verification (OTP) — optional in development
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
MAIL_FROM="FITTRACK" <no-reply@yourdomain.com>
OTP_SECRET=replace-with-another-random-string
OTP_TTL_MINUTES=10
OTP_RESEND_COOLDOWN_SECONDS=60
OTP_MAX_ATTEMPTS=5
```

> **Email verification:** registration creates the account as unverified, emails a 6-digit code and only returns a JWT after `POST /api/auth/verify-otp` succeeds. If `SMTP_*` is not configured in development, the code is printed in the backend console and shown on the verification screen. Production requires SMTP credentials.

Seed the demo data (optional but recommended):

```bash
npm run seed
```

Start the API:

```bash
npm run start      # production
npm run dev        # nodemon
# or
npm start
```

API runs at **http://localhost:3000** — health check: `GET /api/health`.

#### Security middleware included:

- **helmet** — secures HTTP headers, prevents XSS and clickjacking
- **express-rate-limit** — limits repeated requests to same endpoint (100 requests per 15min per IP)
- **express-mongo-sanitize** — prevents NoSQL injection attacks through query sanitization
- **morgan** — HTTP request logger with response time tracking (< 1-2s target)
- Custom error handler with normalized error messages

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

### Demo account

```text
Email:    demo@fittrack.com
Username: alexcarter
Password: demo1234
```

The seed includes 22 workouts across 30 days, reusable routines, 7 days of meals, 7 progress check-ins with performance metrics, 5 reminders, notifications and a support ticket.

---

## Production build

```bash
cd frontend
npm run build
```

`backend/server.js` automatically serves `frontend/dist` when it exists, including SPA fallback for client-side routes. Start the backend with `NODE_ENV=production` and the whole app is available on the configured `PORT` (default **3000**).

> Set a strong `JWT_SECRET` and a production `MONGO_URI` before deploying. Keep `CLIENT_URL` aligned with your deployed frontend origin.

---

## API reference

All resource routes require `Authorization: Bearer <token>` except register/login.

### Core API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Create unverified account and email a 6-digit OTP (requires `consentGiven: true`) |
| POST | `/api/auth/verify-otp` | Verify email with `{ email, otp }` — returns the JWT |
| POST | `/api/auth/resend-otp` | Resend the verification code (60s cooldown) |
| POST | `/api/auth/login` | Sign in with email or username (blocked until the email is verified) |
| GET | `/api/auth/me` | Current user |
| PUT | `/api/auth/profile` | Update profile (name, username, email, measurements) |
| PUT | `/api/auth/preferences` | Theme, units, notifications, isPublic toggle |
| PUT | `/api/auth/password` | Change password |
| POST | `/api/auth/avatar` | Upload avatar (multipart `avatar`) |

### Community endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/community/search` | Search users by username/name with sorting |
| GET | `/api/community/users/:id` | Public athlete profile with stats and recent workouts |
| POST | `/api/community/:id/follow` | Follow/unfollow a user (triggers notification) |
| GET | `/api/community/feed` | Get community feed with posts from followed users |
| POST | `/api/community/forum` | Create a forum post |
| GET | `/api/community/forum` | List forum posts |
| POST | `/api/community/forum/:id/comment` | Add a comment/reply (triggers notification) |

### GDPR endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/gdpr/consent` | Get consent status |
| PUT | `/api/gdpr/consent` | Update consent status |
| GET | `/api/gdpr/export` | Export all personal data as JSON |
| DELETE | `/api/gdpr/account` | Permanently delete account |

### Report endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/reports/monthly?month=11&year=2026` | Get monthly report data |
| GET | `/api/reports/available-months` | List all available reporting months |

---

### Extended API reference

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/notifications` | List user notifications + unread count |
| PUT | `/api/notifications/read-all` | Mark all notifications read |
| PUT | `/api/notifications/:id/read` | Mark one notification read |
| DELETE | `/api/notifications/:id` | Delete a notification |
| GET/POST | `/api/reminders` | List / create reminders |
| PUT/DELETE | `/api/reminders/:id` | Update / delete reminder |
| PATCH | `/api/reminders/:id/toggle` | Enable / disable reminder |
| GET | `/api/workouts/exercise-history` | Exercise list + per-exercise progression (`?name=`) |
| GET | `/api/nutrition/history` | Search/filter meal history (`?search=&mealType=&from=&to=`) |
| GET/POST | `/api/routines` | List / create reusable workout routines |
| PUT/DELETE | `/api/routines/:id` | Update / delete a routine |
| GET | `/api/insights/weekly` | Personalized weekly insights (workouts, nutrition, progress, recommendations) |
| GET | `/api/insights/patterns?days=30` | Detected workout patterns over the last N days |
| GET | `/api/water?date=YYYY-MM-DD` | Daily water intake log |
| POST/DELETE | `/api/water` · `/api/water/:id` | Add / remove water log entries |
| GET | `/api/achievements` | Earned and locked achievements |

---

### Validation & errors

Errors return `{ "message": "..." }` with the appropriate status (`400`, `401`, `404`, `500`). Mongoose validation, duplicate keys and invalid IDs are normalized by the error middleware.

---

## WCAG Accessibility

FITTRACK targets Level AA compliance. Implemented accessibility features:

- **Keyboard navigability**: Interactive elements are reachable via Tab, with logical focus order; modals close on Escape
- **Semantic HTML**: Heading hierarchy (`h1`-`h6`), `button` elements for actions, `label` elements associated with inputs
- **`alt` tags**: Descriptive alt text on informative images
- **`aria-labels`**: Labels on complex widgets, modals, toggle switches and icon-only buttons
- **Color contrast**: Gold `#D4A359` against matte black `#0B0B0B` exceeds 4.5:1 contrast ratio
- **Resize text**: Content reflows and remains usable at 200% zoom

> **Pending accessibility work:** modal focus trapping, `aria-live` toast announcements, a skip-to-content link, and `prefers-reduced-motion` support are not yet implemented. Run `axe`/Lighthouse before claiming full compliance.

---

## Security hardening

- **helmet** — Sets secure HTTP headers (CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, etc.)
- **express-rate-limit** — Auth endpoint limited to 100 requests per 15 minutes; brute-force protection
- **express-mongo-sanitize** — Strips `$` and `.` from user input to prevent NoSQL injection
- **Helmet content security policy** — Restricts resource loading to same-origin by default
- **Error messages** — Normalized to avoid leaking stack traces or database details in production
- **Input validation** — All API endpoints validate payloads via Mongoose schema enforcement
- **CORS** — Configured to allow only registered origins with credential support

---

## Automated backups

- **Backup utility** (`/backend/utils/backup.js`) uses a `setTimeout` scheduler to export all MongoDB collections daily at 2:00 AM
- Exports to `/backend/backups/` as dated JSON files per collection (users, notifications, forumPosts, progress, nutritions, workouts)
- Each backup includes only data relevant to the collection, excluding `__v` version keys
- Manual trigger: `node backup.js --immediate`
- Backups can be restored by importing the JSON files back into MongoDB

---

## Logging & monitoring

- **Access logs** — Morgan writes every API request (method, URL, status, response time, size) to `backend/logs/access.log`.
- **Application & error logs** — `backend/utils/logger.js` writes structured lines to `backend/logs/app.log` and `backend/logs/error.log`.
- **Rotation** — files rotate automatically at 5 MB; rotated files are timestamped.
- **Test mode** — logging is skipped when `NODE_ENV=test`; set `LOG_TO_FILE=false` to disable file output entirely.
- **Health check** — `GET /api/health` returns service status for uptime monitors and load balancers.

---

## Test suite

```bash
cd backend
npm test
```

Built with **Jest** and **supertest**. Test coverage includes:

- **Auth tests**: Register (with consent + unique username), OTP verification and resend, login gating, username login, profile updates, me endpoint, password policy
- **Community tests**: User search, follow/unfollow, forum posts, comments
- **GDPR tests**: Consent management, data export, account deletion
- **Tracking tests**: Workout CRUD/search/tag filtering/exercise history, nutrition summaries and history search, progress performance metrics, routine CRUD
- **Feature tests**: Achievement awarding (once-only), notification preference suppression, achievements API

The suite currently contains **46 tests across 5 suites**.

Run with `npm test` — tests use a local test database named `fittrack_test`.

### Full end-to-end smoke test

```bash
cd backend
npm run test:e2e
```

This boots the real Express app against a throwaway database (`fittrack_e2e`), then exercises
every major HTTP flow: health and static build, registration → OTP verification → email/username
login, profile/avatar/password, workouts with tags and exercise history, routines, nutrition and
water, progress/performance metrics, achievements, reports, reminders and notifications, support
tickets, community/forum/following, GDPR consent/export/deletion, backups, and file logging.

Each run drops its database and removes its generated avatar, backup directory and uploaded files.
It requires MongoDB to be running locally and prints a pass/fail line per check with a final total.

---

## Design system

- **Backgrounds**: `#0B0B0D` deep matte black, `#141518` charcoal, glass `rgba(24,25,29,0.85)`.
- **Accent**: Metallic gold gradient `#D4A359 → #B8863B` for CTAs, rings, active nav and highlights.
- **Type**: Oswald Bold Italic for display headings, Inter for UI/body.
- **Motifs**: Gold hairline borders, dot-grid textures, diagonal corner accents, dumbbell + pulse logo.
- **Themes**: Signature *Dark Gold* by default; *Light* available in Settings → Appearance.
- **Charts**: Custom SVG — weekly volume bars, calorie ring, macro bars, smoothed weight line with gradient fill.

---

## Notes & next steps

- Reminders are persisted and managed in-app; email delivery is available when SMTP is configured, and push delivery is not yet implemented.
- The seeded support replies are simulated for demo purposes; replace with an agent console or helpdesk integration.
- Units preference (metric/imperial) is applied across the dashboard, workouts, routines, progress, achievements, reports and settings.
- Consider integrating Socket.io for real-time follower/following notifications (the bell currently polls every 60s).
- Add two-factor authentication for enhanced account security.
- Implement data retention policy for GDPR right to erasure workflows.