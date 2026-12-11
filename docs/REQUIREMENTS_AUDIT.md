# FITTRACK — Requirements Audit

**Audited:** 1 December 2026
**Basis:** Aptech eProject brief (functional + non-functional requirements) and the implementation in this repository.
**Verified:** `frontend/npm run build` ✅ and `backend/npm test` ✅ (5 suites, 46 tests passing).

## 0. Implementation Update (post-audit)

The following gaps from this audit have since been implemented and verified:

- **Metric/imperial units** now convert across Dashboard, Workouts, Routines, Progress, Achievements, Reports, Settings and the weight/trend charts. The API remains metric-canonical.
- **Notification deep links** are fixed: follower notifications route to `/community/:id`; forum notifications route to `/community?post=<id>` with scroll-and-highlight.
- **Analytics added**: workout frequency toggle, workout mix donut, macro-distribution bar, measurement trend chart, performance trend chart, and a dashboard body-progress widget with sparkline.
- **Notification preferences honored**: `pushNotifications` gates in-app records, `emailNotifications` gates email; reminders send email when SMTP is configured.
- **Achievement notifications**: badges are evaluated on write, awarded once, and notified (workout/meal/water/progress flows).
- **Accessibility**: modal focus trap + focus restore, `aria-live` toasts, skip link, global `focus-visible` outlines and `prefers-reduced-motion` support.
- **Security/GDPR**: password minimum raised to 8, health check pings MongoDB, export includes routines and uploaded-file manifest, deletion unlinks uploads and removes the user's comments on others' posts.
- **Docs**: false Socket.io / in-memory MongoDB / node-cron / AI-chatbot claims removed; unused `openai` dependency removed; project brief moved from root `.env` to `docs/PROJECT_BRIEF.md`.

Remaining known gaps are listed at the end of this document.

---

## 1. Verdict

The application is **substantially complete** and the core user journey works: registration → OTP → login → dashboard → workouts → routines → nutrition → progress → achievements → reports → reminders → community → support → settings/privacy.

It is **not yet 100% aligned with the brief**. The gaps are concentrated in:

1. **Units preference has no effect** (stored only; every screen is hard-coded to kg/cm).
2. **Analytics depth** — no workout-frequency chart, no macronutrient distribution view, no measurement/performance trend charts, and the dashboard has no progress widget.
3. **Notification delivery** — email/push preferences are inert, reminders are in-app only, and goal-achievement notifications do not exist.
4. **Two notification deep links are broken** (`/profile/:id` and `/community/forum/:id` have no routes).
5. **QA / operations** — no frontend or end-to-end tests, no security testing, no APM/uptime setup, no off-site backup/restore, no horizontal-scaling configuration.
6. **Required video is not present** (only a demo script exists).
7. **Documentation claims several things that are not implemented** (Socket.io, in-memory MongoDB tests, node-cron, and an AI chatbot).

**Rough coverage:** ~80–85% of functional requirements fully met, ~60–70% of non-functional requirements met or evidenced.

---

## 2. Functional Requirements Matrix

Legend: ✅ implemented · ⚠️ partial · ❌ missing

### User management

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Register with unique username + password | ✅ | `User.js` unique username, `authController.register`, `Register.jsx` |
| Registration includes name, email, profile picture | ⚠️ | Name/email/goal/consent collected; avatar upload is only in Settings → Profile |
| Secure login | ✅ | JWT bearer tokens, bcrypt (10 rounds), login by email or username, OTP gate |
| Personalized profile (picture, name, basic info) | ✅ | Community public profile (`Profile.jsx`), own details in Settings |
| Update profile | ✅ | `PUT /api/auth/profile`, avatar upload, password change |

### Fitness tracking

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Create/edit/delete workouts | ✅ | `workoutController.js`, `Workouts.jsx` |
| Exercise name, sets, reps, weights, notes | ✅ | `Workout.js` exercise schema + workout notes |
| Workout categories and tags | ✅ | 6 types, up to 10 tags, type/tag filters |
| Create/edit/delete routines | ✅ | `routineRoutes.js`, `Routines.jsx` |
| Routine exercises with sets/reps/weights/notes | ✅ | `WorkoutRoutine.js` |
| Nutrition logging by meal type | ✅ | Breakfast/lunch/dinner/snack; `Nutrition.jsx` |
| Food items, quantities, nutritional details | ⚠️ | Name, servings, calories, protein/carbs/fats; no quantity + unit (g/cup/piece) |
| Progress: weight, measurements, performance metrics | ✅ | Weight, body fat, muscle mass, 5 measurements, HR, VO₂ max, 5K, big three lifts |
| Graphs/visuals of progress over time | ⚠️ | Weight trend chart only; measurements and performance metrics are latest-value tiles with change, not charts |
| Dashboard overview (workouts, nutrition, progress) | ⚠️ | Shows workouts, nutrition, streak, water; **no progress/weight widget** |
| Workout analytics: lifting progress | ✅ | Per-exercise history chart in `Achievements.jsx` |
| Workout analytics: frequency | ⚠️ | Weekly chart plots **minutes**; `stats.weekly[].workouts` and `byType` are returned but unused |
| Workout analytics: exercise history | ✅ | `GET /api/workouts/exercise-history`, chart + table |
| Nutrition analytics: calorie intake | ✅ | Daily ring + 7-day intake bars |
| Nutrition analytics: macronutrient distribution | ⚠️ | Macro grams vs goals only; no %-of-calories distribution (pie/stacked bar) |
| Nutrition analytics: daily trends | ✅ | 7-day intake chart |
| Activity notifications: workout completion | ⚠️ | Notifies on create only; toggling `completed` on update does not notify |
| Activity notifications: goal achievement | ❌ | Achievements are computed on read; no notification when a badge is earned |
| Activity notifications: new follower / forum reply | ✅ | Created in `communityRoutes.js` (but see broken links below) |
| Search workouts / meals / users | ✅ | Each section has its own search |
| Filters + sorting | ✅ | Workout type/tag, meal type, community sort; API also supports date ranges not exposed in UI |
| Mobile responsiveness | ✅ | Sidebar drawer, mobile workout cards, responsive grids |
| Reports + PDF/CSV/Excel export | ✅ | `Reports.jsx`; monthly + custom range |
| Reminders/alerts for workouts/meals/goals | ⚠️ | Workout, meal, water, sleep, weigh-in, custom; no “goal” type and in-app only |
| Settings/preferences (notifications, units, theme) | ⚠️ | Theme works; **units and notification toggles are stored but never applied** |
| Feedback/support | ⚠️ | Ticket CRUD + FAQ; support side is a canned auto-reply, no agent console |

---

## 3. Non-Functional Requirements Matrix

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Response time 1–2 s | ⚠️ | Fast locally; no measurements; 1.16 MB main bundle and no code-splitting warning |
| Scalability / hundreds of concurrent users | ⚠️ | Stateless JWT is good; no load test; in-memory rate limiting, local uploads, local backups, per-instance scheduler |
| Security: encryption | ⚠️ | bcrypt passwords; PII at rest is plain; HTTPS/TLS only if deployed correctly; no field-level encryption |
| Security: authentication | ⚠️ | JWT + OTP + helmet + sanitize; password min is only 6, no 2FA, no account lockout, no token revocation/refresh |
| Security: authorization | ✅ | Controllers scope every query by `req.user._id`; community respects `isPublic` |
| Privacy: GDPR | ⚠️ | Consent, JSON export, account deletion; export omits routines and uploaded files; deletion does not remove files or comments authored on others’ posts |
| Privacy: user consent/control | ✅ | Consent checkbox, withdraw consent, `isPublic` visibility toggle |
| Reliability: 99% uptime | ❌ | No deployment/uptime configuration or maintenance communication; runtime health endpoint is static |
| Reliability: automated backups | ⚠️ | Daily JSON export at 02:00, 14-day retention; local disk only, no encryption/off-site/restore test |
| Usability / UI | ✅ | Consistent design system, empty states, toasts, responsive layouts |
| Accessibility WCAG AA | ⚠️ | Semantic headings, labels, alt text, aria-labels, Escape-to-close modal; **no focus trap, no aria-live toasts, no skip link, no `prefers-reduced-motion`, limited chart alternatives** |
| Cross-browser compatibility | ⚠️ | Modern React/Vite/Tailwind; no browser test evidence or polyfill strategy |
| Horizontal scalability | ❌ | Local disk uploads/backups, in-memory rate limit, scheduler in every instance; no Redis/object storage/queue config |
| Logging & monitoring | ⚠️ | Morgan access log + app/error logs + health endpoint; no APM, metrics, DB health, or alerting |
| Test coverage (unit/integration/e2e) | ⚠️ | 42 backend API tests pass; no frontend unit tests, no E2E, no coverage thresholds, no CI |
| Security testing | ❌ | No penetration/security test artifacts |
| User documentation | ✅ | `docs/USER_GUIDE.md`, in-app FAQ, `docs/DEMO_SCRIPT.md` |
| Developer documentation | ⚠️ | README + project summary + endpoint tables; no architecture/deployment/API spec and several inaccuracies |
| Demo video | ❌ | Only the shot list exists |

---

## 4. Confirmed Bugs

1. **Broken follower notification link** — `communityRoutes.js:169` creates `/profile/:id`, but the only profile route is `/app/community/:id` (`App.jsx:55`). Clicking the notification falls through to `*` and redirects to the landing page.
2. **Broken forum notification links** — `communityRoutes.js:250,319` create `/community/forum/:postId`; there is no such route and no post-detail page. The notification cannot open the discussion.
3. **Private-profile copy is wrong** — Settings says “only your followers can view” (`Settings.jsx:398`), but `communityRoutes.js:78` blocks **everyone except the owner**, including followers.
4. **Root `.env` is not an env file** — it contains the original project brief. The real configuration is `backend/.env`; the root file should be moved to `docs/` to avoid confusion.
5. **Stray file `0`** (contains `21`) at the project root.

---

## 5. Missing Features — Prioritised Plan

### P0 — Required by the brief, visible gaps

#### 5.1 Make units of measurement actually work

**Where:** `frontend/src/utils/units.js` (new), `Progress.jsx`, `Workouts.jsx`, `Routines.jsx`, `Achievements.jsx`, `Reports.jsx`, `Dashboard.jsx`, `Settings.jsx`.

**Approach**
- Keep the API canonical in metric (kg/cm) so existing data stays valid.
- Add helpers: `kgToLb`, `lbToKg`, `cmToIn`, `inToCm`, `formatWeight(kg, units)`, `formatLength(cm, units)` with unit labels.
- Read `user.preferences.units` via `useAuth()` and replace every hard-coded `kg`/`cm` string.
- Convert on display and convert form input back to metric before POST/PUT.
- Make report headers/units dynamic.
- Add unit tests for conversion + rounding.

#### 5.2 Fix notification links

- Follower link → `/community/${currentUser._id}`.
- Forum link → either add `/app/community/forum/:postId` (detail page) or link to `/community` with the post highlighted (`/community?post=...` + scroll/highlight).
- Extend `resolveNotificationLink` only for real routes; add a smoke test that every notification `link` matches a route.

#### 5.3 Complete the demo video

Record using `docs/DEMO_SCRIPT.md`; include the passing test output and successful production build in the final segment. This is an explicit deliverable in the brief.

#### 5.4 Fix documentation claims

Update `README.md` / `project-summary.md`:
- Remove “Socket.io” (notifications poll every 60s).
- Remove “in-memory MongoDB” (tests use a real `fittrack_test` database).
- Replace “node-cron” (it uses `setTimeout`).
- Fix “exercise history in Workouts” (it lives in Achievements).
- Either implement `/api/chatbot` + floating assistant or remove the chatbot sections and the unused `openai` dependency.
- Remove “styles/ accessibility folder” claim (folder does not exist).

### P1 — Functional depth and quality

#### 5.5 Add the missing analytics
- Workout frequency: bar chart from `stats.weekly[].workouts`.
- Workout mix: donut from `stats.byType`.
- Nutrition distribution: % of calories from protein/carbs/fat (stacked bar or donut).
- Progress: selectable performance-metric line chart (`summary.chart` already returns `bodyFat`, `runTime5k`, `benchPress`; extend it to all six metrics).
- Measurements: trend chart for waist/chest/arms.
- Dashboard: fetch `/progress/summary` and show latest weight, change since start, and a mini sparkline.

#### 5.6 Make notification preferences real
- Add a `channel` argument to `utils/notify.js` (`in_app`, `email`).
- Respect `preferences.pushNotifications` for in-app records and `preferences.emailNotifications` for email.
- Send reminder emails through the existing Nodemailer setup (currently only OTP uses it).
- Add a weekly summary email (optional).
- Add tests proving a disabled preference suppresses delivery.

#### 5.7 Notify on goal/achievement completion
- Extract badge evaluation into `backend/services/achievements.js` returning newly earned badges.
- Call it after workout/nutrition/progress/water mutations.
- Create a notification (and optional email) for each newly earned badge.
- Deduplicate so a badge notifies once (e.g. `Achievement` collection or unique notification key).
- Notify when a workout is marked `completed` on update.

#### 5.8 Accessibility pass
- Add a skip-to-content link in `AppLayout`.
- Trap focus in `Modal.jsx`, focus the first field on open, restore focus on close.
- Add `role="status" aria-live="polite"` to the toast container.
- Add `aria-describedby` + inline error text for forms.
- Add `prefers-reduced-motion` CSS and replace animation-only feedback where needed.
- Give charts `role="img"` + descriptive `aria-label`/text summary (WeeklyChart, Achievement chart).
- Run `axe`/Lighthouse and fix findings.

#### 5.9 Security hardening
- Minimum 8–12 character password with a basic strength check.
- Stricter login/OTP rate limits (separate from the global 100/15 min limit).
- Add `app.set('trust proxy', 1)` and per-route limits for production.
- Short-lived access token + refresh token, or httpOnly cookie auth; add token revocation on password change.
- Enable HTTPS redirect/HSTS in deployment; document TLS termination.
- Consider field-level encryption or MongoDB Atlas encryption for PII at rest.
- Add 2FA (TOTP) as an optional setting.
- Run `npm audit`, add `helmet` CSP report-only first, and schedule an OWASP ZAP baseline scan.

#### 5.10 GDPR completeness
- Export `WorkoutRoutine` records and a manifest of uploaded files (avatar + progress photos).
- On deletion, unlink avatar/progress files from `backend/uploads` and remove the user’s comments from other users’ forum posts.
- Document data-retention and consent-withdrawal behavior.

### P2 — Testing, operations, scalability

#### 5.11 Test suite
- Add Vitest + React Testing Library for components/hooks (units conversion, auth context, forms).
- Add Playwright E2E: register → verify → login → log workout → add meal → check progress → export report → delete account.
- Add coverage reporting and CI (GitHub Actions): lint, unit, API, E2E, build.
- Add `npm audit` and a security scan job.

#### 5.12 Backups and monitoring
- Upload backups to off-site object storage (S3/R2), encrypt them, and add a documented restore script + quarterly restore test.
- Make `GET /api/health` ping MongoDB and report version/uptime.
- Add APM/Sentry, request IDs, and alerting for 5xx rate/latency.
- Add a status/maintenance page and a maintenance-mode flag.

#### 5.13 Horizontal scalability
- Move rate limiting to Redis.
- Store uploads in S3-compatible object storage; serve via CDN/signed URLs.
- Run reminders/backups as a single worker or use a distributed lock.
- Add `compression`, static asset caching, and route-level code splitting (the 1.16 MB bundle warning).
- Document load-balancer/health-check deployment (stateless JWT means no sticky sessions needed).

#### 5.14 Remaining functional polish
- Add quantity + unit to nutrition entries (keep `servings` for compatibility).
- Add a “goal” reminder type and optional target weight/goal tracking.
- Expose date-range filters already supported by the workout/nutrition APIs.
- Allow avatar upload during registration (or explicitly document that it is available after signup).
- Replace the canned support auto-reply with an agent/admin workflow or clearly label it as a demo.

---

## 6. Suggested Completion Order

1. P0 items (units, links, video, docs) — 1–2 days.
2. P1 analytics + notification preferences + goal notifications — 2–3 days.
3. P1 accessibility + security + GDPR — 2–3 days.
4. P2 tests, monitoring, backups, scalability — 3–5 days.
5. Re-run `npm test`, `npm run build`, Lighthouse/axe, and a manual mobile/browser pass; re-record the video if UI changed.

---

## 7. Acceptance Checklist

- [ ] Settings → Imperial changes every weight/length value and report header.
- [ ] Follower and forum notifications open the correct screen.
- [ ] Dashboard shows latest weight + change + sparkline.
- [ ] Workout frequency, workout mix, macro distribution, performance and measurement charts render real data.
- [ ] Disabling email/push notifications suppresses the corresponding delivery.
- [ ] Earning a badge creates a one-time notification.
- [ ] Reminder fires in-app (and by email when enabled).
- [ ] Keyboard-only user can open/close modals, use the sidebar, and hear toasts.
- [ ] `axe`/Lighthouse accessibility score ≥ 90 on Dashboard, Workouts, Nutrition, Progress.
- [ ] GDPR export includes routines and file manifest; deletion removes uploaded files.
- [ ] `npm test` passes, frontend build succeeds, E2E suite passes.
- [ ] Backup restore has been performed successfully from an off-site copy.
- [ ] Demo video is recorded and stored with the submission.
