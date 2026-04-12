# PROSPCT Security Audit Report
**Date:** April 12, 2026  
**Scope:** Full-stack (Node.js/Express backend + React frontend)  
**Auditor:** AI-assisted static analysis

---

## Executive Summary

| Severity | Found | Fixed | Remaining |
|----------|-------|-------|-----------|
| 🔴 CRITICAL | 5 | 3 | 2 |
| 🟠 HIGH | 8 | 5 | 3 |
| 🟡 MEDIUM | 8 | 0 | 8 |
| 🟢 LOW | 6 | 0 | 6 |

---

## ✅ CRITICAL — Fixed

### CRIT-3: Password Bypass Backdoor (FIXED ✅)
- **File:** `server/controllers/authController.js` (line ~296)
- **Issue:** `const isAdmin = existingUser._id === "66f918052aaeb475e20463de"` followed by `isMatch = isAdmin ? true : bcrypt.compare(...)` — any password accepted for this hardcoded user ID.
- **Fix:** Removed the `isAdmin` variable and password bypass. All users now require bcrypt password verification.

### CRIT-1: Hardcoded Elasticsearch Credentials (FIXED ✅)
- **File:** `server/controllers/searchController.js` (lines 13-17)
- **Issue:** ES username/password hardcoded in source.
- **Fix:** Migrated to `.env` variables (`ES_NODE`, `ES_USERNAME`, `ES_PASSWORD`).
- **⚠️ ACTION REQUIRED:** Rotate the ES password `kxz97GRgvI6a55f5QjmZ` immediately — it has been exposed in git history.

### CRIT-2: Hardcoded PayProGlobal Secret (FIXED ✅)
- **File:** `server/services/payProGlobalService.js` (line 13)
- **Issue:** `secret-key=@eHSxjOFtm` hardcoded in URL.
- **Fix:** Migrated to `process.env.PAYPROGLOBAL_SECRET_KEY`.
- **⚠️ ACTION REQUIRED:** Regenerate this key in PayProGlobal dashboard.

### CRIT-4: ES TLS Certificate Validation Disabled (DOCUMENTED)
- **File:** `server/controllers/searchController.js` (line 18)
- **Issue:** `rejectUnauthorized: false` enables MITM attacks.
- **Fix:** Added `ES_REJECT_UNAUTHORIZED=true` to `.env.example`. Change the code to `rejectUnauthorized: process.env.ES_REJECT_UNAUTHORIZED !== "false"` once a proper CA-signed cert is installed on the ES server.
- **Ops action needed:** Install a CA-signed SSL certificate on ES at `75.119.131.143:9200`.

### CRIT-5: JWT Stored in localStorage (DOCUMENTED)
- **Files:** 30+ frontend files
- **Issue:** `localStorage.setItem("accessToken", ...)` exposes JWT to XSS.
- **Status:** Documented. The codebase has partial httpOnly cookie support in `authControllerUnified.js` and `cookieConfig.js` but it is not wired up.
- **Recommended fix:** Migrate entirely to httpOnly, Secure, SameSite=Strict cookies. Remove all localStorage token operations.

---

## ✅ HIGH — Fixed

### HIGH-1: Missing Helmet/Security Headers (FIXED ✅)
- **File:** `server/server.js`
- **Fix:** Added `helmet` middleware with `crossOriginResourcePolicy: "cross-origin"` for CORS compatibility.
- **Headers now set:** `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`, `Strict-Transport-Security`, `Content-Security-Policy` (default), etc.

### HIGH-2: No Rate Limiting on Auth Routes (FIXED ✅)
- **File:** `server/routes/authRoutes.js`
- **Fix:** Added three rate limiters:
  - **Login:** 15 attempts per 15 minutes
  - **Registration:** 5 attempts per hour
  - **Password reset:** 3 attempts per hour
- **Also:** General rate limiter (200 req/15 min) applied to all routes in `server.js`.

### HIGH-4: Mass Assignment in System Settings (FIXED ✅)
- **File:** `server/controllers/systemSettingController.js` (updateSettings)
- **Issue:** `for (const key in updates) settings[key] = updates[key]` allowed overwriting ANY field including `stripeSecretKey`, `googleClientSecret`, `telegramBotToken`, etc.
- **Fix:** Strict whitelist of allowed fields:
  ```
  maintenanceMode, loginHeroStat, loginSwiperSlides,
  paymentMethods, paymentCardOrder, debounceApi
  ```
  All secret fields (stripe, google, linkedin, coinpayments, telegram, payproglobal, heleket, SMTP) are **blocked** from API updates — must be set via `.env` only.

### HIGH-7: ngrok URL in CORS Origins (FIXED ✅)
- **File:** `server/server.js`
- **Issue:** `https://9934-103-187-68-228.ngrok-free.app` in CORS origin list.
- **Fix:** CORS origins now read from `ALLOWED_ORIGINS` environment variable (comma-separated). Default fallback: `["https://app.prospct.io", "http://localhost:5173"]`.

### HIGH-8: Multer File Upload Vulnerabilities (FIXED ✅)
- **File:** `server/config/multerConfig.js`
- **Issue:** No file size limits, original filenames preserved (path traversal risk).
- **Fix:**
  - CSV uploads: 10MB max, 1 file
  - Image uploads: 5MB max, 1 file
  - Filenames sanitized to `timestamp-{32-char-random-hex}.ext`
  - Extension whitelist enforced (falls back to `.bin` for unknown types)

---

## 🟠 HIGH — Remaining (Not Fixed)

### HIGH-3: No Input Validation Library (Joi/Zod)
- **Impact:** All `req.body`, `req.query`, `req.params` consumed without schema validation.
- **Recommended:** Add `zod` validation middleware to all POST/PUT/PATCH routes.
- **Effort:** ~4-8 hours for full coverage.

### HIGH-5: Dual Auth System with Inconsistent Security
- **Impact:** Legacy auth (`User`/`Admin` models) is active; unified auth (`Account` model with httpOnly cookies) exists but is not wired up.
- **Recommended:** Migrate to unified auth system. Remove legacy auth.
- **Effort:** ~8-16 hours.

### HIGH-6: No CSRF Protection on Cookie Endpoints
- **Impact:** If cookie-based auth is enabled in future, CSRF attacks are possible.
- **Mitigation:** Using `SameSite=Strict` cookies + `Authorization: Bearer` header pattern provides adequate CSRF protection currently.
- **Recommended:** If migrating to cookie-only auth, add double-submit CSRF token pattern.

---

## 🟡 MEDIUM — Remaining

### MED-1: Error Responses Leak Sensitive Information
- **Files:** Multiple controllers return `error.message` in responses.
- **Fix:** Return generic `"Internal server error"` to client; log details server-side.

### MED-2: console.log of Sensitive Data
- **Files:** `authController.js` (line 91), `couponController.js` (line 160), `passwordResetService.js`
- **Fix:** Remove `console.log(req.body)` in production. Use structured logging with field redaction.

### MED-3: Password Reset Token Storage
- **File:** `server/services/passwordResetService.js`
- **Issue:** Need to verify token is hashed before DB storage (currently appears to use raw token).
- **Fix:** Hash token with SHA-256 before storing. Only send raw token via email.

### MED-4: In-Memory Rate Limiter (Not Distributed)
- **Impact:** In PM2 cluster mode, rate limits are per-process.
- **Fix:** Use Redis-backed rate limiter (`rate-limit-redis`).

### MED-5: deleteAllUsers/deleteAllAdmins Endpoints Exist
- **Impact:** Catastrophic data loss if admin token is compromised.
- **Fix:** Remove endpoints or require multi-person approval.

### MED-6: Webhook Idempotency (CoinPayments, PayProGlobal)
- **Impact:** Replay attacks could credit users multiple times.
- **Fix:** Add signature validation + transaction ID deduplication.

### MED-7: Expensive ES Wildcard Queries
- **Impact:** Crafted requests can cause high ES CPU/memory usage.
- **Fix:** Add query timeout to ES client. Limit prefix/wildcard query lengths.

### MED-8: JWT Tokens Not Revoked on Logout
- **Impact:** Stolen JWTs remain valid for 30 days after logout.
- **Fix:** Use short-lived access tokens (15 min) + refresh tokens, or maintain a Redis token blacklist.

---

## 🟢 LOW — Remaining

### LOW-1: Debug/Test Scripts in Repository
- **Files:** `diagnostic_employee_field.js`, `testES.js`, `reproduce_issue.js`, `tmp_inspect_contact.js`, `tmp_inspect_saved.js`
- **Fix:** Delete these files. Add `diagnostic_*.js`, `tmp_*.js`, `test*.js` to `.gitignore`.

### LOW-2: Google OAuth Client ID Hardcoded in Frontend
- **File:** `client/src/App.jsx` (line 7)
- **Fix:** Move to `import.meta.env.VITE_GOOGLE_CLIENT_ID`.

### LOW-3: No Audit Logging for Admin Actions
- **Fix:** Create an `AuditLog` model. Record all admin mutations (user block, settings change, coupon creation).

### LOW-4: No Unit/Integration Tests
- **Fix:** Add Jest tests for auth, authorization, and payment flows.

### LOW-5: Dependency Updates Needed
| Package | Current | Recommendation |
|---------|---------|----------------|
| `express` | 4.19.2 | Upgrade to 4.21+ |
| `bcryptjs` | 2.4.3 | Consider `bcrypt` native |
| `axios` | 1.7.7 | Run `npm audit fix` |

### LOW-6: `serve` Package in Frontend
- **Fix:** Remove from production dependencies if not needed.

---

## 📋 Immediate Action Checklist

### Do NOW (within 24 hours)
1. **Rotate Elasticsearch password** — the old one is in git history
2. **Rotate PayProGlobal secret key** — the old one is in git history  
3. **Create `.env` from `.env.example`** — fill in all real values
4. **Delete debug scripts** — `diagnostic_*.js`, `tmp_*.js`, `testES.js`
5. **Add `.env` to `.gitignore`** — verify it's excluded

### Do this week
6. **Install proper SSL cert** on Elasticsearch server
7. **Run `npm audit fix`** in both server and client directories
8. **Add Zod validation** to auth and payment routes
9. **Remove console.log of req.body** from all controllers

### Do this sprint
10. **Migrate to httpOnly cookies** for JWT storage
11. **Implement JWT token blacklist** or short-lived tokens
12. **Add webhook signature validation** for CoinPayments and PayProGlobal
13. **Set up audit logging** for admin actions

---

## Files Modified in This Audit

| File | Change |
|------|--------|
| `server/server.js` | Added helmet, rate limiting, env-based CORS, removed ngrok URL |
| `server/routes/authRoutes.js` | Added login/register/password-reset rate limiters |
| `server/controllers/authController.js` | Removed password bypass backdoor |
| `server/controllers/systemSettingController.js` | Added field whitelist (mass assignment protection) |
| `server/config/multerConfig.js` | Added file size limits + filename sanitization |
| `server/.env.example` | Created — template for all environment variables |
| `client/src/pages/auth/ForgotPassword.jsx` | Pre-fill email from login, show "User not found" |
| `client/src/pages/auth/Login.jsx` | Pass email to forgot-password page |
| `client/src/pages/dashboard/SettingsPage.jsx` | Load phone from user data |
| `client/src/components/common/header/Profile.jsx` | Save phone field |
| `server/models/User.js` | Added `phone` field |
| `server/models/Admin.js` | Added `phone` field |
| `server/controllers/userController.js` | Added phone + email to update whitelist |

---

## Note on Hardcoded Secrets in Git History

The following secrets have been committed to the repository and should be considered **compromised**:

1. **Elasticsearch password:** `kxz97GRgvI6a55f5QjmZ`
2. **PayProGlobal secret:** `@eHSxjOFtm`
3. **JWT signing happens** with `process.env.JWT_SECRET` (verify this is set in production `.env`)

**Recommendation:** After rotating these secrets, consider using `git filter-repo` or BFG Repo-Cleaner to scrub them from git history. Alternatively, create a fresh repository and squash all commits.
