# Prospct — B2B Lead & Contact Database

Prospct is a full-stack B2B lead-generation SaaS. It lets users search a database of **60+ million business contacts**, narrow results with 20+ filters, save contacts and companies to lists, enrich and verify email addresses, import/export data in bulk, and manage all of it through credits, plans, and team workspaces.

The platform has two frontends — a user-facing dashboard (React SPA) and a full admin console — backed by a single Node.js/Express API (port 4000) that talks to MongoDB, Elasticsearch, and Redis, and integrates five payment providers.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Repository Layout](#repository-layout)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Core Workflows](#core-workflows)
- [API Overview](#api-overview)
- [Background Jobs & Real-Time](#background-jobs--real-time)
- [Admin Console](#admin-console)
- [Scripts & Maintenance](#scripts--maintenance)
- [Deployment](#deployment)
- [Documentation Map](#documentation-map)
- [Security Notes](#security-notes)

---

## Features

### Search & Data
- **Contact search** — 60M+ business contacts with 20+ filters: country, city/state, ZIP, job title, industry, keywords, seniority, gender, email status, employee range, person name, revenue range, stage, email type, organization name, founded year, and sort order.
- **Feature-gated filters** — advanced filters (keywords, seniority, employee range, revenue, email status/type, etc.) are locked on the Free plan and unlocked by paid plans via a `useFeatureAccess` permission hook.
- **Company search** — unique companies deduplicated by normalized name/domain, with its own filter set (company, city/state, country, ZIP, location, industry, keywords, employees, domain).
- **Cursor-based pagination** — fast, stable pagination across large result sets, with a two-phase batch + count fetch so the table renders instantly while totals load in the background.
- **Suggestions** — autocomplete for city, industry, keywords, job title, company name, and domain.

### Organize
- **Lists & folders** — create lists (contacts/companies) inside folders; drag-and-drop-style organization with shareable URLs.
- **Saved contacts, companies & searches** — one-click save, saved-search snapshots with share-state, recent searches, and full-cursor restore.

### Work With Data
- **Email verification** — single (syntax check) and bulk verification (CSV upload with live Socket.IO progress bars, Debounce-backed).
- **Data enrichment** — look up missing company info (LinkedIn/Facebook/Twitter slugs, addresses) with debounced company suggestions.
- **Import & export** — CSV/XLS/XLSX import, CSV/Excel export of filtered results, custom column selection.

### Monetization & Billing
- **Credits** — email/phone/verification/export credit pools, per-action deduction with a full audit ledger (`CreditLedger`), insufficient-funds handling.
- **Plans & subscriptions** — official plans, custom per-user plans, annual toggle, coupons, and add-ons.
- **Payments** — Stripe, FastSpring, Heleket, PayProGlobal, and CoinPayments, with a consistent pending-transaction → webhook/IPN → fulfillment flow.
- **Special deals & vouchers** — admin-managed discount deals and a voucher API for external purchases (idempotent, redeemable on the public `/redeem` page).

### Collaboration
- **Team workspaces** — invite members by email/link; members operate inside the **owner's** workspace and share the owner's credits/data; RBAC with owner / admin / member roles.
- **Roles & permissions** — dynamic server-side permission resolution (`Team` members + `User.role`), never trusting frontend role claims.

### Auth & Notifications
- **Auth** — email/password with OTP verification, Google OAuth, LinkedIn OAuth, Telegram login, password reset, and a separate admin login.
- **Notifications** — real-time in-app notifications via Socket.IO plus email, with per-user preferences.

### Admin Console
- Full CRUD for users, teams, admins, plans, custom plans, subscriptions, transactions, coupons, and special deals; import data; and dashboard analytics (revenue, user growth, plan distribution, payment-gateway revenue).

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 5, Tailwind CSS 3, Zustand, TanStack React Query, Axios, Socket.IO client, Recharts, Framer Motion |
| **Backend** | Node.js (Express 4), Mongoose 8 (MongoDB), Socket.IO, Bull (Redis queues), node-cron, Winston, Nodemailer, Multer |
| **Search** | Elasticsearch 8 (`contacts_search` index) — primary engine; MongoDB `contacts_v5` query builder kept as a compatibility path |
| **Data stores** | MongoDB (source of truth), Elasticsearch (search), Redis (caching + queues) |
| **Payments** | Stripe, FastSpring, Heleket, PayProGlobal, CoinPayments |
| **OAuth** | Google, LinkedIn, Telegram |
| **Infrastructure** | Single Ubuntu VPS, PM2 process manager, Nginx reverse proxy, Let's Encrypt TLS, GitHub Actions (push-to-deploy) |

---

## Architecture

```
                     ┌─────────────────────────────────────────────┐
                     │                React SPA                     │
                     │  User dashboard  •  Admin console            │
                     │  Zustand store  •  React Query  •  Axios     │
                     └───────────────┬─────────────────────────────┘
                                     │  HTTP (JSON) + Socket.IO
                                     ▼
                     ┌─────────────────────────────────────────────┐
                     │          Express API  (port 4000)           │
                     │  auth  search  saved  lists  credits  plans  │
                     │  payment  teams  import  verify  admin  ...  │
                     │  rate-limit  helmet  CORS  error-handler     │
                     └───────┬──────────────┬──────────────┬────────┘
                             │              │              │
                             ▼              ▼              ▼
                      ┌───────────┐   ┌─────────────┐   ┌───────────┐
                      │  MongoDB  │   │Elasticsearch│   │   Redis   │
                      │ (source of│   │ contacts_   │   │ cache +   │
                      │  truth)   │   │ search /    │   │  Bull Q   │
                      └───────────┘   │ companies   │   └───────────┘
                                      └─────────────┘
```

### Key architectural decisions

- **One Express process** serves both the user API and admin API, with shared rate limiting (400 req/15 min/IP general; stricter auth limits) and a zero-crash global error handler that never calls `process.exit()`.
- **Dual search stack.** Elasticsearch is the live search engine. A MongoDB-native query builder (`buildMongoQuery`) remains for compatibility and bulk-save paths. The `SEARCH_BACKEND` env flag toggles between them.
- **Two-phase search UX.** The client fires `/api/search/batch` for the first rows + cursor, then `/api/search/count` in the background (with retries) for totals — so the table paints fast on 60M documents.
- **Redis caching layer** — search results (120s), counts (600s), saved-ID sets (300s), suggestions (60s), and company search (300s), all invalidated on save/delete.
- **Credits live on the user record** and are mutated through a single `creditManager` utility; every change is written to a `CreditLedger` for audit.
- **Payments are transaction-first**: every checkout creates a PENDING `Transaction`; the webhook/IPN marks it COMPLETED/FAILED and then applies benefits. FastSpring events are deduplicated on a unique `eventId`.
- **Team members share the owner's workspace**: `workspaceContextMiddleware` resolves `req.workspaceOwner` so members see the inviting owner's credits and data.

---

## Repository Layout

```
PROSPCT/
├── client/                     # React + Vite frontend (user app + admin console)
│   └── src/
│       ├── pages/              # auth, dashboard, search, settings, billing, admin, payment
│       ├── components/         # search, contact, company, lists, auth, admin, common
│       ├── store/              # Zustand global store (store.js)
│       ├── api/                # mutation layer
│       ├── services/           # search, payment window, FastSpring
│       ├── hooks/              # filter logic, checkout, credit deduction, packages
│       └── utils/              # apiConstant, authServices, export, notification socket...
├── server/                     # Node.js + Express backend
│   ├── server.js               # entry point (port 4000)
│   ├── config/                 # db.js, elasticsearch.js, multerConfig.js, cookieConfig.js
│   ├── routes/                 # 30+ route groups mounted in server.js
│   ├── controllers/            # route handlers
│   ├── models/                 # 33 Mongoose models
│   ├── middleware/             # auth, RBAC, workspace context, feature access, errors
│   ├── services/               # search, payments, subscription, permission, export...
│   ├── utils/                  # creditManager, encryption, email, logger, socket...
│   ├── jobs/                   # renewPackages (auto-renewal cron)
│   ├── queues/                 # fastSpringQueue, emailVerificationQueue (Bull)
│   ├── seeders/                # seedSpecialDeals, seedTestVoucher
│   └── scripts/                # migrations, index builders, health checks, cache population
├── docs/                       # feature/architecture docs (see Documentation Map)
├── .github/workflows/          # CI/CD (SSH deploy on push to main)
├── .env.example                # minimal backend env template
├── guide.md                    # Voucher generation API guide
├── payCheckup.md               # Payment gateway audit & fixes
├── report.md                   # Full infrastructure audit report
└── prospct_nginx.conf          # Production Nginx config
```

---

## Getting Started

### Prerequisites

- Node.js 18+ (LTS recommended)
- MongoDB 6.0+
- Elasticsearch 8.x (`contacts_search` index)
- Redis

### 1. Backend

```bash
cd server
npm install
cp .env.example .env        # then fill in real values (see env tables below)
npm run dev                 # starts nodemon on http://localhost:4000
```

Health check: `GET http://localhost:4000` → `"Server is working fine."`

The server validates `INVITE_TOKEN_SECRET` (min 16 chars) at startup and boots the FastSpring worker queue on boot.

### 2. Frontend

```bash
cd client
npm install
cp .env.example .env.local  # then fill in VITE_* values
npm run dev                 # Vite dev server on http://localhost:5173
```

**Note:** there is no Vite dev proxy. The client derives the API and WebSocket base URL from the window hostname in `client/src/utils/apiConstant.js` — `localhost`/`127.0.0.1`/`192.168.x`/`10.x`/`.local` resolve to `http://localhost:4000`, everything else resolves to `https://app.prospct.io`.

### 3. Verify

- Open `http://localhost:5173`, register (OTP email verification), then explore search.
- Sign in at `http://localhost:5173/admin-login` for the admin console.

---

## Environment Variables

### Server (`server/.env`)

| Group | Variables |
|---|---|
| **Core** | `MONGO_URI` / `MONGODB_URI`, `MONGO_DB`, `MONGO_COLL` (`contacts_v5`), `JWT_SECRET`, `INVITE_TOKEN_SECRET`, `NODE_ENV` |
| **URLs / CORS** | `FRONTEND_URL`, `BACKEND_URL`, `CLIENT_URL`, `SERVER_URL`, `SERVER_BASE_URL`, `SUCCESS_URL`, `CANCEL_URL`, `ALLOWED_ORIGINS` (comma-separated) |
| **Redis** | `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` |
| **Elasticsearch** | `ES_HOST`, `ES_USER`, `ES_PASS`, `ES_INDEX`, `ES_TLS_REJECT_UNAUTHORIZED`, `ES_MAX_RETRIES`, `ES_REQUEST_TIMEOUT` |
| **Payments** | `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`; `FASTSPRING_ACCESS_KEY`, `FASTSPRING_API_USER`, `FASTSPRING_API_PASS`, `FASTSPRING_STOREFRONT`, `FASTSPRING_PRIVATE_KEY`, `FASTSPRING_CERTIFICATE`, `FASTSPRING_WEBHOOK_SECRET`; `COINPAYMENTS_PUBLIC_KEY`, `COINPAYMENTS_PRIVATE_KEY`; `HELEKET_API_KEY`, `HELEKET_MERCHANT_ID`; `PAYPROGLOBAL_ENCRYPTION_KEY`, `PAYPROGLOBAL_IV` |
| **OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_BOT_TOKEN` |
| **Email (SMTP)** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` |
| **Services** | `DEBOUNCE_API`, `GEMINI_API_KEY`, `VOUCHER_API_KEY`, `FILTER_CACHE_ENABLED` |
| **Search flags** | `SEARCH_BACKEND` (`mongodb`/`elasticsearch`), `FALLBACK_TO_MONGO`, `TYPESENSE_HOST`, `TYPESENSE_PORT`, `TYPESENSE_PROTOCOL`, `TYPESENSE_API_KEY`, `TYPESENSE_COLLECTION`, `TYPESENSE_MAX_RETRIES`, `TYPESENSE_RETRY_DELAY_MS` |

> `.env.example` at the repo root is intentionally minimal (Mongo + ES only). Many variables can also be supplied at runtime through the `SystemSetting` singleton (see `server/models/SystemSetting.js`).

### Client (`client/.env.local`)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend REST base URL |
| `VITE_WS_URL` | WebSocket URL for notifications / verification progress |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `VITE_LINKEDIN_CLIENT_ID` | LinkedIn OAuth client ID |
| `VITE_ENABLE_PAYMENTS` | Enable payment UI (true/false) |
| `VITE_ENABLE_SUBSCRIPTIONS` | Enable subscription UI (true/false) |
| `VITE_ENABLE_AFFILIATE` | Enable affiliate program |
| `VITE_GOOGLE_ANALYTICS_ID` | GA tracking ID |
| `VITE_SENTRY_DSN` | Sentry error-tracking DSN |
| `VITE_APP_NAME`, `VITE_APP_VERSION`, `VITE_SUPPORT_EMAIL` | Branding / support |
| `VITE_REQUEST_TIMEOUT`, `VITE_DEBUG` | Dev settings |

> Never put secret keys in `VITE_*` vars — they are embedded in the client bundle.

---

## Core Workflows

### Search & pagination

1. `LeadRightSec.jsx` builds a filter set; when filters settle (debounced), the client calls `POST /api/search/batch`.
2. The server resolves saved/list IDs, runs a fast indexed `_id` fetch (Stage 1, 5s timeout), then fetches full `_source` docs for those IDs (Stage 2), tagging each as saved/new.
3. `POST /api/search/count` computes total/saved/new counts in the background (cached 600s); the client retries up to 7 times at 5s intervals.
4. Pagination is cursor-based on MongoDB `_id` (`POST /api/search/batch/next`).

### Credits

Every credit-consuming action (export, verify, save) deducts through `POST /api/credits/deduct` → `creditManager`. Each mutation writes a `CreditLedger` entry. Insufficient balance returns `INSUFFICIENT_FUNDS`, surfaced as an upgrade prompt.

### Payments

All five gateways share one lifecycle:

```
client checkout → server creates PENDING Transaction
                → redirect / popup to gateway
                → gateway webhook/IPN (signature-verified)
                → Transaction marked COMPLETED (or FAILED / PARTIAL_PAYMENT)
                → applyTransactionBenefits() grants credits/plan
```

Webhook paths: `/api/payment/stripe/webhook` (raw body), `/api/payment/fastspring/webhook` (HMAC-SHA256 over raw body + event dedup), `/api/payment/heleket/ipn` (MD5), `/api/payment/payproglobal/ipn`, `/api/payment/coinpayments/ipn`.

### Vouchers & special deals

1. External purchase → `POST /admin/special-deals/requests` (guarded by `VOUCHER_API_KEY`, optional) returns a `PROSPCT-XXXX` voucher + redeem URL.
2. Redemption is **idempotent on `invoice_number`** — retries return the original voucher.
3. User opens `/redeem?code=...`, validates via `GET /api/vouchers/validate/:code`, then redeems (existing user) or register-and-redeems (new user) → `SpecialDealRedemption` (pending/approved/suspended/rejected).
4. Admin approves → credits granted, logged with `source: "redeem"`.
5. Seeded deals DEAL1K–DEAL10K cover 1–10 codes ($49–$490) with proportional contact + verification credits.

See `guide.md`, `docs/special-deals-voucher-system.md`, and `server/voucher-flow.md`.

### Team workspaces & RBAC

- Owners invite members; a member's requests are executed against the **owner's** workspace (`req.workspaceOwner`).
- Permissions are resolved server-side: global role (`User.role`) + team role (`Team.members`) → flags like `isTeamOwner`, `canManageBilling`, `canInvite`.
- Billing/credit actions are owner-only; the frontend hides/shows controls per `server/UI_ROLE_RULES.md`.

### Auth

- User: JWT in `localStorage` (`userAccessToken`), refreshed on app mount via `/api/auth/verify-token`.
- Admin: JWT in an httpOnly-ish cookie (`adminAccessToken`) — coexists with the user session (`SmartRedirect` lets you pick).
- Registration requires OTP email verification; Google/LinkedIn/Telegram OAuth is supported.

---

## API Overview

All routes are mounted in `server/server.js`. User routes require `Authorization: Bearer <token>` unless noted.

| Base path | Description |
|---|---|
| `/api/auth` | Register, login, OTP verify, token verify, logout, Google/LinkedIn/Telegram, password reset, `adminLogin` |
| `/api/search` | Contact search, batch + cursor, count, export CSV, details, suggestions, shared search |
| `/api/companies` | Unique company counts, search, stats |
| `/api/saved` | Saved contacts (list/add/delete) |
| `/api/saved-companies` | Saved companies (list/add/delete/cleanup) |
| `/api/credits` | Deduct, history, balance |
| `/api/list`, `/api/list/folder` | Lists + folders CRUD, page data |
| `/api/recent-searches`, `/api/saved-searches` | Search snapshot CRUD |
| `/api/email-verify` | Single + bulk verification, uploads, results |
| `/api/plans`, `/api/custom-plans` | Plan catalog (official), upgrade/assign, admin CRUD |
| `/api/payment` | Stripe / FastSpring / CoinPayments / PayProGlobal / Heleket checkout + webhooks/IPNs |
| `/api/users` | Current user, admin user CRUD, profile picture |
| `/api/coupons` | Coupon CRUD, `GET /code/:code` |
| `/api/special-deals` | Deal CRUD, redeem, request-redeem, admin approve/reject |
| `/admin/special-deals/requests` | External voucher generation API (optional `X-Api-Key`) |
| `/api/vouchers` | Public validate, redeem, register-and-redeem |
| `/api/admin` | Admin CRUD, team management, `import-contacts` |
| `/api/admin/settings` | System settings (public + admin), layout order, test email |
| `/api/admin/api-health` | Pings Stripe/CoinPayments/Google keys → `failingApis` |
| `/api/subscriptions`, `/api/transactions` | Subscription & transaction admin CRUD |
| `/api/data` | Admin dashboard aggregations (revenue, signups, KPI, gateway split) |
| `/api/team` | Create team, invite link, join, member roles, leave |
| `/api/import` | CSV/XLS/XLSX upload + sync (feature-gated) |
| `/settings/notifications` | Notification preferences, push |
| `/api/invite` | Invite send/verify/revoke |
| `/api/contact` | Custom-plan request (email to support) |

---

## Background Jobs & Real-Time

| Job | Where | What it does |
|---|---|---|
| **Package auto-renewal** | `server/jobs/renewPackages.js` | Cron (`0 */6 * * *`): refills active-package credit pools, writes `FREE_REFILL` ledger entries, advances renewal period |
| **FastSpring processor** | `server/queues/fastSpringQueue.js` | Inline (non-Bull) webhook processor; email-based fallback matching when an order ID isn't in the event |
| **Email-verification queue** | `server/queues/emailVerificationQueue.js` | Bull queue polling the Debounce bulk API for uploaded CSV results |
| **Socket.IO** | `server/utils/socket.js` | Per-user rooms (`user_<id>`); pushes `notification` events and (optionally) `creditsUpdated` via a MongoDB change-stream observer |

---

## Admin Console

Admin area is served by the same React app under `/admin/*` (guarded by the `adminAccessToken` cookie). Capabilities:

- **Users** — list, teams, add/edit/update, block toggle
- **Admins** — manage admin accounts
- **Plans / custom plans** — CRUD, pricing, feature limits
- **Subscriptions / transactions** — CRUD + search
- **Coupons** — discount code CRUD
- **Special deals** — deal CRUD, redemption requests, voucher requests, assigned
- **Data** — import contacts
- **Settings** — system settings, checkout layout, theme, login slides
- **Analytics** — revenue over time, user signups, transaction & subscription breakdowns, plan distribution, payment-gateway revenue, KPI summary

---

## Scripts & Maintenance

Run from `server/`:

| Category | Scripts |
|---|---|
| **Migrations** | `migrateCredits.js`, `migrateMembersToUsers.js`, `migrateSpecialDeals.js`, `migrateExistingVouchers.js` |
| **Indexes** | `createContactsIndexes.js`, `createCompaniesIndexes.js`, `verify_indexes_after_deploy.js` |
| **Cache population** | `populateCompaniesCache.js`, `populateCompaniesCacheBatch.js`, `populateCompaniesCacheAgg.js`, `phase1CompaniesCache.js` |
| **Backfills** | `backfillUserLimits.js`, `backfillEmailDomain.js`, `backfillCompanySocialLinks.js` |
| **Health checks** | `db_health_check.js`, `db_health_check2.js`, `check_vps_ram.js`, `findLargeDocs.js`, `verify_deploy.js` |
| **Webhook testing** | `testFastSpringWebhook.js`, `simulateHeleketIPN.js`, `createTestTransaction.js` |
| **Cleanup** | `cleanupOrphanedAccounts.js`, `cleanupAllOrphanedAccounts.js`, `cleanupMobileField.js` |
| **Seeders** | `seedSpecialDeals.js` (10 deal tiers), `seedTestVoucher.js` |
| **Dev helpers** | `tunnel.js` (localtunnel for testing voucher API), `_debug.js` |

---

## Deployment

### Production topology

Single Ubuntu VPS: React build served by Nginx (`prospct_nginx.conf`) with SPA fallback and `/api` + `/admin/special-deals/requests` proxied to `localhost:4000`; backend managed by PM2 (`prospct-backend`); TLS via Let's Encrypt; HTTP→HTTPS redirect.

### CI/CD

- `.github/workflows/ci-cd.yml` — on push to `main`, SSHes into the VPS and runs `/var/PROSPCT/deploy.sh` (the script itself lives on the server, not in the repo).
- Manual alternative: `server/deploy_frontend.js` (SFTP-uploads the built `client/dist`) and `server/deploy_backend.js` (uploads model files, restarts PM2).

### Post-deploy verification

`server/verify_deploy.js` checks the health endpoint, confirms `contacts_v5` indexes, and smoke-tests a search request.

---

## Documentation Map

| File | Covers |
|---|---|
| [`docs/special-deals-voucher-system.md`](docs/special-deals-voucher-system.md) | Full special-deals + voucher architecture, endpoints, flows |
| [`docs/search-architecture.md`](docs/search-architecture.md) | Search system: query builder, indexes, Redis cache, performance |
| [`docs/search-filters.md`](docs/search-filters.md) | Contact search filters: UI key → field → query type |
| [`docs/search-filters-audit.md`](docs/search-filters-audit.md) | Extended filter audit incl. company search + ES index specs |
| [`docs/companies-filters.md`](docs/companies-filters.md) | Company search filters + dedup strategy |
| [`guide.md`](guide.md) | External voucher generation API integration guide |
| [`server/voucher-flow.md`](server/voucher-flow.md) | Voucher flow: matching logic, seeded deals, response shapes |
| [`server/UI_ROLE_RULES.md`](server/UI_ROLE_RULES.md) | Role-based UI behavior and permission matrix |
| [`payCheckup.md`](payCheckup.md) | Payment gateway audit & fixes (2026-05-24) |
| [`report.md`](report.md) | Full system/infra audit (July 2026): bottlenecks, risks, RCA |
| [`prospct_nginx.conf`](prospct_nginx.conf) | Production Nginx configuration |

---

## Security Notes

- **Rotate credentials before sharing.** Several server scripts (`server/verify_deploy.js`, `server/scripts/*`, deploy helpers) contain hardcoded production credentials — VPS root passwords and MongoDB admin passwords — in plaintext. Rotate these before making the repository public.
- **Secrets in git history.** A GitHub personal access token was previously committed in `server/_vps_*_tmp.js` temp files; the history has been rewritten to remove it. Revoke any token that was ever exposed.
- **CoinPayments IPN is a stub** — BTC payments are not automatically fulfilled.
- **Deprecated auth stack.** The `Account`, `Member`, `authRoutesUnified`, `authControllerUnified`, `authorizationSecure`, and `memberAuthMiddleware` files are legacy and should not be used for new routes (see `middleware/authMiddleware.js` for the current approach).
- **Don't add secrets to `client/.env`** — `VITE_*` variables are bundled into the client and are not private.
