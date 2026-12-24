# FITTRACK — Production Deployment Guide (Vercel + Railway + MongoDB Atlas)

This guide walks through deploying FITTRACK as a split production stack:

```
┌─────────────────────────┐        HTTPS / JSON         ┌─────────────────────────┐
│  Frontend (React + Vite)│ ──────────────────────────▶ │  Backend (Express API)  │
│  Hosted on Vercel       │  VITE_API_URL → /api/*      │  Hosted on Railway      │
└─────────────────────────┘                             └───────────┬─────────────┘
                                                                    │ Mongoose
                                                                    ▼
                                                        ┌─────────────────────────┐
                                                        │  MongoDB Atlas (fittrack)│
                                                        └─────────────────────────┘
                                                        Email API (Brevo / Resend) → OTP emails
```

The repository is already prepared for this split deployment:

| Layer | File | Purpose |
| --- | --- | --- |
| Frontend | `frontend/vercel.json` | Vite framework preset, SPA rewrites, security headers |
| Frontend | `frontend/src/api/client.js` | Reads `VITE_API_URL`, normalizes `/api`, resolves `/uploads/*` via `assetUrl()` |
| Frontend | `frontend/.env.example` | Documents `VITE_API_URL` |
| Backend | `backend/railway.json` | Nixpacks build (`npm ci`), start (`npm start`), health check `/api/health` |
| Backend | `backend/server.js` | `trust proxy`, CORS via `CLIENT_URL`, production env validation, graceful shutdown |
| Backend | `backend/config/paths.js` | Configurable `UPLOAD_DIR`, `LOG_DIR`, `BACKUP_DIR` for Railway volumes |
| Backend | `backend/.env.example` | Every environment variable documented |

### Current live deployment

| Resource | URL / location |
| --- | --- |
| Frontend (Vercel) | https://fittrack-nine-theta.vercel.app |
| Backend (Railway) | https://fittrack-api-production-6c5b0640.up.railway.app |
| Health check | https://fittrack-api-production-6c5b0640.up.railway.app/api/health |
| Railway project / service | `fittrack` / `fittrack-api` (region `ams`, volume `fittrack-api-volume` mounted at `/data`) |
| Database | MongoDB Atlas `cluster0.45dobzw.mongodb.net` → database `fittrack` (seeded demo account) |
| CORS | Railway `CLIENT_URL=https://fittrack-nine-theta.vercel.app`; Vercel `VITE_API_URL` points to the Railway URL |
| Email (OTP) | **Pending API key** — Railway Free/Trial/Hobby blocks outbound SMTP ports, so registration currently returns `503 MAIL_NOT_CONFIGURED`. Add `BREVO_API_KEY` (recommended) or `RESEND_API_KEY` in Railway Variables. |

---

## 1. Prerequisites

- GitHub repository with this project pushed (Railway and Vercel both deploy from Git).
- **MongoDB Atlas** cluster with a database user and a connection string (already provided by you).
- **Email delivery** for OTP / verification emails (required in production — see §2.2).
  - **On Railway Hobby/Trial/Free, outbound SMTP ports (25/465/587) are blocked**, so use an HTTPS email API: **Brevo** (`BREVO_API_KEY`, recommended — allows a verified Gmail sender address) or **Resend** (`RESEND_API_KEY`, requires a verified domain).
  - Gmail SMTP (App Password) works locally and on Railway Pro or higher, but will time out on Railway Hobby.
- Vercel account + token (and Railway account + token when deploying via CLI).
- Optional: custom domain.

> **Security note:** the MongoDB password was shared over chat. Rotate the database user's password in Atlas → Database Access after deployment (or before), then update `MONGO_URI` on Railway. Never commit `.env` files or tokens.

---

## 2. Environment Variables

### 2.1 Vercel (frontend project)

| Variable | Example | Notes |
| --- | --- | --- |
| `VITE_API_URL` | `https://fittrack-api.up.railway.app` | Public Railway backend URL. The app appends `/api` automatically. **Must be set before building.** Vite inlines it at build time — changing it requires a new deployment. |

Set it for **Production** (and **Preview** if you want preview deployments to work). Do not add `/api` twice; `https://host` and `https://host/api` both work.

### 2.2 Railway (backend service)

| Variable | Required | Example / Notes |
| --- | --- | --- |
| `NODE_ENV` | ✅ | `production` |
| `MONGO_URI` | ✅ | `mongodb+srv://<user>:<pass>@cluster0.xxxxx.mongodb.net/fittrack?retryWrites=true&w=majority` — note the `/fittrack` database name. Aliases also accepted: `MONGODB_URI`, `MONGO_URL`, `DATABASE_URL`. URL-encode special characters in the password (`@` → `%40`, `#` → `%23`, etc.). |
| `JWT_SECRET` | ✅ | 48+ random bytes, e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | recommended | `7d` |
| `OTP_SECRET` | ✅ | Separate random string from `JWT_SECRET` (same generator command) |
| `OTP_TTL_MINUTES` | optional | `10` |
| `OTP_RESEND_COOLDOWN_SECONDS` | optional | `60` |
| `OTP_MAX_ATTEMPTS` | optional | `5` |
| `BREVO_API_KEY` | one of | Brevo transactional API key (`xkeysib-...`). **Recommended on Railway Hobby** — send over HTTPS. Verify the sender address in Brevo → Senders & Domains first. |
| `RESEND_API_KEY` | one of | Resend API key (`re_...`). Sends over HTTPS; requires a verified sending domain. |
| `SMTP_HOST` | one of | Only works where outbound SMTP is allowed (local dev, Railway Pro+). e.g. `smtp.gmail.com`, `smtp-relay.brevo.com`. |
| `SMTP_PORT` | one of | `587` (STARTTLS) or `465` (SSL) |
| `SMTP_SECURE` | one of | `false` for 587, `true` for 465 |
| `SMTP_USER` | one of | SMTP username (for SendGrid: `apikey`) |
| `SMTP_PASS` | one of | SMTP password / API key / Gmail App Password |
| `MAIL_FROM` | ✅ | `FITTRACK <ladlamuneeb242@gmail.com>` or `FITTRACK <no-reply@yourdomain.com>` — sender must be verified with your email provider |
| `CLIENT_URL` | ✅ | Exact Vercel production origin, e.g. `https://fittrack.vercel.app` (no trailing slash). Comma-separated list allowed. `CLIENT_URLS` accepts an additional comma-separated list. |
| `ALLOW_VERCEL_PREVIEWS` | optional | `true` allows `https://*.vercel.app` preview deployments through CORS |
| `TRUST_PROXY` | recommended | `1` — defaults to `1` automatically when `NODE_ENV=production` |
| `RATE_LIMIT_MAX` | optional | Default `500` requests per IP per window (all `/api/*` routes) |
| `RATE_LIMIT_WINDOW_MINUTES` | optional | Default `15` |
| `LOG_TO_FILE` | recommended on Railway | `false` (Railway captures stdout; container disk is ephemeral) |
| `ENABLE_BACKUPS` | recommended on Railway | `false` unless a volume is mounted (a backup written to ephemeral disk is lost on redeploy) |
| `UPLOAD_DIR` | if volume attached | `/data/uploads` (see §4 Persistent uploads) |
| `PORT` | auto | Railway injects `PORT`; do not set it manually |

> `NODE_ENV=production` also disables the development OTP shortcut: the OTP is never returned in the API response, and without an email provider configured registration fails fast with `503 MAIL_NOT_CONFIGURED` instead of pretending to send mail.
>
> Priority order in `backend/utils/mailer.js`: `BREVO_API_KEY` → `RESEND_API_KEY` → SMTP (`SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`).

---

## 3. Step-by-step Deployment

### Step A — MongoDB Atlas

1. Open **Atlas → Database Access**: ensure the database user has read/write access to the `fittrack` database (e.g. role *Atlas admin* or *Read and write to any database*).
2. Open **Atlas → Network Access**: allow Railway's outbound traffic.
   - Simplest: add IP access list entry `0.0.0.0/0` (allow from anywhere) — acceptable for a hobby deployment; restrict later using Railway static outbound IPs if available.
3. Connection string (already received from you):
   ```
   mongodb+srv://<db_user>:<db_password>@cluster0.45dobzw.mongodb.net/fittrack?retryWrites=true&w=majority
   ```
   If the password contains URL-reserved characters, percent-encode them.
4. (Optional) Verify from a machine with working SRV DNS:
   ```bash
   cd backend
   set MONGO_URI=mongodb+srv://...
   node -e "require('mongoose').connect(process.env.MONGO_URI).then(async()=>{console.log(await require('mongoose').connection.db.admin().ping()); process.exit(0)})"
   ```

### Step B — Deploy Backend to Railway

**Dashboard method (recommended):**

1. Railway → **New Project → Deploy from GitHub repo** → select this repository.
2. Open the service → **Settings → Source → Root Directory** → set to `backend`.
   - This is required. `backend/railway.json` lives there; if the root is the repo root, the build will not find the backend `package.json` as expected.
3. **Variables** tab → add all required backend variables from §2.2 (at minimum `NODE_ENV`, `MONGO_URI`, `JWT_SECRET`, `OTP_SECRET`, an email provider (`BREVO_API_KEY` on Railway Hobby — SMTP ports are blocked), `MAIL_FROM`, `CLIENT_URL` placeholder `https://your-app.vercel.app`, `LOG_TO_FILE=false`, `ENABLE_BACKUPS=false`).
4. **Settings → Networking → Generate Domain** (target port is taken from `PORT`/default `3000`). Copy the public URL, e.g. `https://fittrack-api.up.railway.app`.
5. Deploy (Railway builds with `npm ci` and runs `npm start` from `railway.json`). Watch the **Deploy Logs** for `MongoDB connected` and `FITTRACK API running`.
6. Verify health:
   ```bash
   curl -i https://fittrack-api.up.railway.app/api/health
   # 200 OK: {"status":"ok", ..., "database":{"state":"connected","ok":true}}
   ```

**CLI method (once a Railway token is provided):**

```bash
# From repository root
npx @railway/cli login --token "$RAILWAY_TOKEN"
npx @railway/cli link            # choose the project / create one
npx @railway/cli variables --set NODE_ENV=production --set MONGO_URI=... ...
npx @railway/cli up backend --service fittrack-backend
npx @railway/cli domain --service fittrack-backend   # generate public domain
```

**Optional — seed demo account:**

```bash
# Demo login: demo@fittrack.com / demo1234 (also username: alexcarter)
# Run from a machine that can reach Atlas, or via Railway shell:
MONGO_URI="mongodb+srv://..." npm run seed --prefix backend
```

> `npm run seed` resets/recreates only the demo account's data. Skip it for a clean production database or if you have real user data.

**Optional — persistent uploads:**

Railway container storage is ephemeral: avatars and progress photos stored on disk disappear on every redeploy. To persist them:

1. Service → **Settings → Volumes → Add Volume**, mount path `/data`.
2. Add variable `UPLOAD_DIR=/data/uploads`.
3. Redeploy. (If you skip this, uploads still work between deploys but reset on redeploy/restart.)
   - For multi-instance or durable production storage, move uploads to S3/Cloudflare R2 and serve via CDN later.

### Step C — Deploy Frontend to Vercel

**Dashboard method (recommended):**

1. Vercel → **Add New → Project** → import the GitHub repository.
2. **Root Directory** → select `frontend` (click *Edit* next to Root Directory).
   - Framework preset auto-detects **Vite**; `frontend/vercel.json` sets `npm ci`, `npm run build`, output `dist`, SPA rewrites and security headers.
3. **Environment Variables** → add:
   - `VITE_API_URL` = `https://fittrack-api.up.railway.app` (your Railway domain from Step B)
   - Apply to **Production** (and **Preview** if desired).
4. Click **Deploy** → copy the production URL, e.g. `https://fittrack.vercel.app`.

**CLI method (once a Vercel token is provided):**

```bash
npx vercel login --token "$VERCEL_TOKEN"        # or: export VERCEL_TOKEN=...
cd frontend
npx vercel link --yes --project fittrack-frontend
npx vercel env add VITE_API_URL production      # paste Railway backend URL
npx vercel --prod
```

### Step D — Connect CORS (Railway → Vercel)

1. In Railway → backend service → **Variables**, set:
   ```
   CLIENT_URL=https://fittrack.vercel.app
   ```
   Add a custom domain and/or preview support if needed:
   ```
   CLIENT_URL=https://fittrack.vercel.app,https://www.yourdomain.com
   ALLOW_VERCEL_PREVIEWS=true
   ```
   (No trailing slash. Origins must match the browser address bar exactly, including `www`.)
2. Railway redeploys automatically when variables change.
3. If the Vercel URL is changed later, update `CLIENT_URL` on Railway and `VITE_API_URL` on Vercel (then redeploy the frontend).

---

## 4. Post-Deployment Verification Checklist

Run through this on the production URLs after both deploys finish:

- [ ] `GET https://<railway-domain>/api/health` returns `200` with `"status":"ok"` and `database.ok: true`.
- [ ] Frontend landing page loads at `https://<vercel-domain>` with no console errors.
- [ ] Browser DevTools → Network: API calls go to `https://<railway-domain>/api/...`, not the Vercel domain.
- [ ] **Register** a brand-new account → OTP email arrives (check spam) → `POST /api/auth/verify-otp` succeeds → redirected to `/app`.
- [ ] **Login** with email and with username works; wrong password shows a clean error.
- [ ] **Dashboard** loads stats, nutrition ring, weekly volume chart, recent workouts and water tracker.
- [ ] Refresh the browser on a nested route such as `/app/workouts` → SPA rewrite serves the app (no Vercel 404).
- [ ] Create / edit / delete a **workout**; create a **routine**; add a **meal**; add a **progress check-in**.
- [ ] **Settings → upload avatar** → image displays after refresh; avatar also shows in header and Community.
  - If using a Railway volume: confirm `UPLOAD_DIR=/data/uploads` and that `GET https://<railway-domain>/uploads/<file>` returns 200.
- [ ] **Progress photos** upload and display (same origin/volume rules as avatars).
- [ ] **Community** search, follow and forum post work.
- [ ] **Reports** page downloads Excel, CSV and PDF files.
- [ ] **Notifications** bell and **Reminders** page load.
- [ ] `curl -sI -H "Origin: https://<vercel-domain>" https://<railway-domain>/api/health | findstr /I "access-control-allow-origin"` shows the Vercel origin.
- [ ] Invalid API route returns JSON 404; server logs visible in Railway **Deploy/Logs**.
- [ ] (Optional) Run local regression before/after: `cd backend && npm test` and `npm run test:e2e`.

### Quick CORS preflight test

```bash
curl -i -X OPTIONS https://<railway-domain>/api/auth/login \
  -H "Origin: https://<vercel-domain>" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type,authorization"
# Expect: 204 and Access-Control-Allow-Origin: https://<vercel-domain>
```

---

## 5. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Frontend shows "Network Error" / blank data; console CORS error | `CLIENT_URL` on Railway does not exactly match the Vercel origin, or `VITE_API_URL` missing | Set `CLIENT_URL=https://<exact-vercel-domain>` on Railway; set `VITE_API_URL` on Vercel and **redeploy** frontend (Vite env is build-time). Check for `www.`, `http://` vs `https://`, trailing slash. |
| API requests go to `https://<vercel-domain>/api/...` and return 404 | `VITE_API_URL` was not set when Vercel built the project | Add env var to Production scope → Vercel **Redeploy** (not just restart). |
| Register returns `503` / `MAIL_NOT_CONFIGURED` | No email provider configured in production | Set `BREVO_API_KEY` (recommended) or `RESEND_API_KEY` plus `MAIL_FROM` on Railway; redeploy if needed. Check Railway logs for `MAIL_SEND_FAILED`. |
| Register returns `502` / `MAIL_SEND_FAILED` after ~2 min | Railway Hobby blocks outbound SMTP ports (25/465/587) — Gmail/SMTP times out | Remove `SMTP_*` vars and use `BREVO_API_KEY` (HTTPS API) or `RESEND_API_KEY`; verify `MAIL_FROM` sender is verified with the provider. |
| Brevo API returns `401`/`400` | Wrong API key or unverified sender | Re-copy the Brevo API key (`xkeysib-...`) into `BREVO_API_KEY`; verify the exact `MAIL_FROM` address under Brevo → Senders & Domains. |
| `MongoServerSelectionError` / DB connection timeout | Atlas Network Access missing Railway IP, wrong password/encoding, or DB name missing | Add `0.0.0.0/0` in Atlas Network Access (or Railway static egress IP); verify `MONGO_URI` contains `/fittrack`; URL-encode special password characters. |
| Railway deploy fails or starts wrong app | Root Directory not set to `backend` | Railway service Settings → Source → Root Directory = `backend`; Redeploy. |
| Railway healthcheck fails | DB unreachable (health returns 503) or missing `JWT_SECRET`/`MONGO_URI` causes fail-fast | Read Deploy Logs; fix env vars; confirm `/api/health` locally against Atlas. |
| Vercel 404 when refreshing `/app/...` | Project root isn't `frontend` (so `frontend/vercel.json` isn't applied) or rewrites missing | Set Root Directory = `frontend`; confirm `frontend/vercel.json` is present and redeploy. |
| `429 Too many requests` | Global rate limit (default 500 req / 15 min / IP) | Tune `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MINUTES` on Railway; ensure `TRUST_PROXY=1` so real client IPs are used behind Railway's proxy. |
| Avatars / progress photos show broken image or disappear | `assetUrl()` not applied (old frontend build), empty `UPLOAD_DIR` volume, or ephemeral disk | Redeploy latest frontend; add Railway volume at `/data` + `UPLOAD_DIR=/data/uploads`. |
| `login` fails with "Invalid email/username or password" for seeded demo user | Seed not run or account deleted | Run `npm run seed` against the production `MONGO_URI`. |
| OTP email lands in spam / not delivered | Sender domain/credentials issue | Verify `MAIL_FROM` matches the verified sender in Brevo/Resend/SMTP provider; add SPF/DKIM when using a custom domain. |

Useful logs:

```bash
npx @railway/cli logs --service fittrack-backend   # Railway logs
npx vercel logs <deployment-url>                   # Vercel runtime/build logs
```

---

## 6. Rollback & Redeploy

- **Vercel:** Project → Deployments → previous deployment → **Promote to Production** (instant rollback). To change `VITE_API_URL`, update env var then **Redeploy**.
- **Railway:** Service → Deployments → previous deployment → **Redeploy**. Environment variable changes trigger an automatic redeploy by default.
- **Database:** Before running destructive actions (`npm run seed`), take an Atlas snapshot/export. The in-app backup job writes JSON exports to `BACKUP_DIR` only if `ENABLE_BACKUPS=true` and a persistent volume is configured.

---

## 7. Production Security Checklist

- [ ] Rotate the MongoDB database password that was shared in chat; update Railway `MONGO_URI`.
- [ ] `JWT_SECRET` and `OTP_SECRET` are long, random, different, and stored only in Railway env vars.
- [ ] `.env` files are never committed (already git-ignored; only `.env.example` files are tracked).
- [ ] Vercel & Railway tokens are used locally/in CI only and revoked/rotated after deployment if shared in chat.
- [ ] `NODE_ENV=production` on Railway; `CLIENT_URL` restricted to real frontend origins (avoid `ALLOW_VERCEL_PREVIEWS=true` unless needed).
- [ ] HTTPS is automatic on both platforms (do not disable).
- [ ] Email provider API key belongs to a dedicated sender (Brevo/Resend) with the sending address verified; never commit the key.
- [ ] Consider removing the seeded demo account in production (or change its password).
- [ ] Configure Atlas backups (M0 has limited snapshots; take manual exports before major changes).
- [ ] Optional hardening next steps: S3/R2 object storage for uploads, refresh-token rotation, 2FA, Redis-backed rate limiting for multiple replicas.
- [ ] **Grok AI chatbot** — `GROK_API_KEY` set on Railway (see below). On Railway Hobby, outbound SMTP is blocked but Grok API calls over HTTPS work. See §9 for activation steps.

---

## 8. Handy Commands

```bash
# Generate strong secrets
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# Local development (two terminals)
cd backend && npm run dev          # API → http://localhost:3000
cd frontend && npm run dev         # Web → http://localhost:5173

# Local production-like build
cd frontend && npm run build
cd backend && npm start            # serves API + frontend/dist on PORT

# Tests
cd backend && npm test             # 46 Jest/supertest tests
cd backend && npm run test:e2e     # 162-check HTTP end-to-end smoke test

# Seed demo account (against prod, with MONGO_URI set)
cd backend && npm run seed
```

---

## 9. Remaining activation step — email delivery (OTP)

The frontend, backend, database, CORS and persistent uploads volume are deployed and verified. The only pending item is outbound email:

- Railway's Free/Trial/**Hobby** plan blocks outbound SMTP ports 25/465/587, so Gmail SMTP (`smtp.gmail.com:587` with an App Password) times out from the Railway container even though it passes `transporter.verify()` locally.
- `backend/utils/mailer.js` now supports HTTPS email APIs: **Brevo** (`BREVO_API_KEY`, recommended — free 300 emails/day and lets you verify a Gmail sender address) and **Resend** (`RESEND_API_KEY`, requires a verified domain). It sends via `https://api.brevo.com/v3/smtp/email` or `https://api.resend.com/emails`.
- Until a key is added, registration fails fast with `503 MAIL_NOT_CONFIGURED` and no OTP is ever returned to the client or shown in the UI.

To activate OTP registration:

1. Create a free Brevo account → **Senders & Domains → Senders → Add a sender** → add `ladlamuneeb242@gmail.com` and click the verification link sent to that inbox.
2. In Brevo → **SMTP & API → API Keys**, create a key (starts with `xkeysib-`).
3. Set it on Railway (the `MAIL_FROM` sender is already set to `FITTRACK <ladlamuneeb242@gmail.com>`):

   ```bash
   npx @railway/cli variable set BREVO_API_KEY=xkeysib-... --service fittrack-api
   ```

   Setting a variable triggers a redeploy automatically. Then register a real account on https://fittrack-nine-theta.vercel.app — the 6-digit code should arrive by email (check spam on first send), expire in 10 minutes, and never appear in the API response or UI.

Alternatively, upgrade the Railway workspace to Pro (unblocks SMTP) and re-add `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER=ladlamuneeb242@gmail.com`, `SMTP_PASS=<app-password>`, or use Resend with a verified custom domain.
