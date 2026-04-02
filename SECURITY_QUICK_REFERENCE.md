# Production Authorization Security - Complete Reference

## Quick Start

### 1. Install dependency
```bash
npm install cookie-parser
```

### 2. Update app.js
```javascript
const express = require("express");
const cookieParser = require("cookie-parser");
const { securityHeaders, sanitizeNoSqlInjection, errorHandler } = require("./middleware/authorizationSecure");

const app = express();

// Global middleware (all routes)
app.use(securityHeaders);
app.use(express.json());
app.use(cookieParser());
app.use(sanitizeNoSqlInjection);

// Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/user", require("./routes/userRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));

// Error handling
app.use(errorHandler);

app.listen(4000);
```

### 3. Update auth controller
```javascript
const { setAuthCookie, clearAuthCookie } = require("../config/cookieConfig");

const login = async (req, res) => {
  // ... validate credentials ...
  const token = jwt.sign({ sub: account._id, role: account.role }, process.env.JWT_SECRET, { expiresIn: "30d", algorithm: "HS256" });
  setAuthCookie(res, token);
  res.json({ message: "Login successful" });
};

const logout = async (req, res) => {
  clearAuthCookie(res);
  res.json({ message: "Logout successful" });
};
```

### 4. Protect all routes
```javascript
const { verifyToken, requireAdmin, requireUser, validateOwnResource } = require("../middleware/authorizationSecure");

// User routes
router.get("/profile", verifyToken, requireUser, controller.getProfile);

// Admin routes
router.get("/users", verifyToken, requireAdmin, controller.listUsers);

// IDOR prevention
router.get("/:userId/data", verifyToken, requireUser, validateOwnResource(), controller.getData);
```

---

## Architecture Overview

```
Request → Global Middleware → Route Middleware → Controller → Response
           ├─ securityHeaders        ├─ verifyToken       ├─ req.user verified
           ├─ express.json()         ├─ requireUser/      ├─ Role known
           ├─ cookieParser()         │  requireAdmin       ├─ Resource ownership
           └─ sanitizeNoSQL          ├─ validateOwn       │  verified
                                     └─ rateLimit         └─ Send response
```

---

## Middleware Reference

### verifyToken
```javascript
// Verifies JWT from httpOnly cookie
// Checks: token exists, valid signature, account exists, not blocked, role matches DB
// Attaches: req.user = { id, role, email, isVerified }

router.get("/protected", verifyToken, controller);
```

**Returns:**
- ✅ 200 - Token valid, continues
- ❌ 401 - No token, invalid, expired, or account not found
- ❌ 403 - Account blocked
- ❌ 500 - Internal error

### requireAdmin / requireUser / checkRole(["ADMIN"])
```javascript
// Validates role (must come after verifyToken)
// Checks JWT role, blocks mismatched roles, logs attempts

router.get("/admin-only", verifyToken, requireAdmin, controller);
router.get("/user-only", verifyToken, requireUser, controller);
router.get("/custom", verifyToken, checkRole(["ADMIN", "MODERATOR"]), controller);
```

**Returns:**
- ✅ 200 - Role authorized, continues
- ❌ 403 - Role not authorized

### validateOwnResource
```javascript
// Prevents IDOR - verifies user can only access own data
// Admins can access any resource (if allowAdmin: true)

router.get("/:userId/data", verifyToken, requireUser, 
  validateOwnResource({ paramName: "userId", allowAdmin: false }), 
  controller
);
```

**Returns:**
- ✅ 200 - Resource owner verified, continues
- ❌ 403 - Not resource owner
- ❌ 400 - Missing parameter

### rateLimit
```javascript
// Prevents brute force / spam attacks
// Tracks requests by IP (or custom key), enforces max per window

router.post("/login", rateLimit({ maxRequests: 10, windowMs: 15*60*1000 }), controller);
router.post("/register", rateLimit({ maxRequests: 5, windowMs: 60*60*1000 }), controller);
```

**Returns:**
- ✅ 200 - Within rate limit
- ❌ 429 - Too many requests, includes retry-after

### optionalAuth
```javascript
// Token verification optional - allows anonymous requests
// If valid token provided, attaches req.user; otherwise continues

router.get("/public-feed", optionalAuth, controller);
// req.user exists if authenticated, undefined if not
```

### sanitizeNoSqlInjection
```javascript
// Validates request body - blocks NoSQL operators
// Prevents injection attacks

app.use(sanitizeNoSqlInjection);
// Blocks: { email: { $ne: null } }, { name: { $regex: ".*" } }
```

### securityHeaders
```javascript
// Adds security headers to all responses
// X-Content-Type-Options: nosniff
// X-XSS-Protection: 1; mode=block
// X-Frame-Options: DENY
// Content-Security-Policy
// Referrer-Policy

app.use(securityHeaders);
```

### csrfProtection
```javascript
// Additional CSRF token validation
// Usually not needed with sameSite=strict + httpOnly

app.use(csrfProtection);
```

---

## Cookie Configuration

```javascript
// Secure Access Token
{
  httpOnly: true,        // JS can't access (XSS protection)
  secure: true,          // HTTPS only (TLS protection)
  sameSite: "strict",    // No cross-site (CSRF protection)
  path: "/",
  maxAge: 30 * 24 * 60 * 60 * 1000  // 30 days
}

// Usage
res.cookie("accessToken", token, config.accessToken);
res.clearCookie("accessToken", config.clear);
```

---

## Common Patterns

### Protect endpoint for single role
```javascript
router.get("/admin/users", verifyToken, requireAdmin, controller);
router.get("/user/profile", verifyToken, requireUser, controller);
```

### Protect endpoint for multiple roles
```javascript
router.get("/dashboard", verifyToken, checkRole(["ADMIN", "MODERATOR"]), controller);
```

### Prevent IDOR on resource endpoint
```javascript
router.get("/:userId/data", verifyToken, requireUser, 
  validateOwnResource({ paramName: "userId" }), 
  controller
);
```

### Rate limit sensitive operations
```javascript
router.post("/login", rateLimit({ maxRequests: 10, windowMs: 15*60*1000 }), controller);
router.post("/register", rateLimit({ maxRequests: 5, windowMs: 60*60*1000 }), controller);
router.delete("/user/:id", rateLimit({ maxRequests: 10, windowMs: 60*60*1000 }), controller);
```

### Public endpoint with optional auth
```javascript
router.get("/posts", optionalAuth, (req, res) => {
  if (req.user) {
    // Personalized feed for authenticated user
  } else {
    // Generic feed for anonymous user
  }
});
```

### Admin-only without IDOR check
```javascript
// Admins can access any user
router.get("/admin/users/:userId", verifyToken, requireAdmin, controller);

// Users can only access own data
router.get("/user/:userId/profile", verifyToken, requireUser, 
  validateOwnResource({ allowAdmin: false }), 
  controller
);
```

---

## Security Checklist

### Authentication
- [ ] All routes behind `verifyToken` (except public endpoints)
- [ ] JWT verified using `HS256` algorithm only
- [ ] Token includes `sub` (account ID) and `role` claims
- [ ] Token verified from httpOnly cookie only
- [ ] Expired tokens return 401
- [ ] Invalid tokens return 401

### Authorization
- [ ] Admin endpoints use `requireAdmin` middleware
- [ ] User endpoints use `requireUser` middleware
- [ ] Role checked in middleware (not just controller)
- [ ] 403 Forbidden for unauthorized roles
- [ ] Role mismatch logged (token vs database)

### IDOR Prevention
- [ ] Resource ownership verified via `validateOwnResource`
- [ ] Users can't access other users' data
- [ ] Admins can access all user data
- [ ] IDOR attempts logged
- [ ] 403 returned on ownership mismatch

### Cookie Security
- [ ] Access token in httpOnly cookie
- [ ] Secure flag set in production
- [ ] sameSite=strict on all auth cookies
- [ ] Cookies cleared on logout
- [ ] Expired cookies re-checked by backend

### Rate Limiting
- [ ] Login endpoint rate limited
- [ ] Registration endpoint rate limited
- [ ] Critical operations rate limited
- [ ] 429 returned on exceeded rate limit
- [ ] IP-based tracking (or custom key)

### Injection Prevention
- [ ] NoSQL injection blocked via sanitization
- [ ] XSS prevented via httpOnly cookies
- [ ] CSRF prevented via sameSite cookies
- [ ] SQL injection N/A (using MongoDB)

### Information Disclosure
- [ ] Password never in response
- [ ] Stack traces not visible to client
- [ ] Error messages generic
- [ ] PII not in logs
- [ ] Security events logged separately

### Monitoring
- [ ] Failed logins logged
- [ ] Failed authorizations logged
- [ ] IDOR attempts logged
- [ ] Rate limit exceeded logged
- [ ] Alerts for suspicious patterns

---

## Common Issues

### Issue: "Cookie not sent with requests"
**Cause:** Missing `credentials: true` in frontend fetch/axios  
**Fix:** Add to all API calls
```javascript
fetch("/api/user/profile", { credentials: "include" });
// or
axios.create({ withCredentials: true });
```

### Issue: "Unauthorized despite valid JWT"
**Cause:** Role in JWT doesn't match database  
**Fix:** Check verifyToken logs for role mismatch warning

### Issue: "CORS error with cookies"
**Cause:** CORS not allowing credentials  
**Fix:** Update CORS config
```javascript
cors({ origin: process.env.CLIENT_URL, credentials: true })
```

### Issue: "Admin endpoints give 403 to admins"
**Cause:** `requireUser` middleware rejecting ADMIN role  
**Fix:** Use `requireAdmin` for admin endpoints
```javascript
router.get("/admin/data", verifyToken, requireAdmin, controller);  // Correct
router.get("/admin/data", verifyToken, requireUser, controller);   // Wrong!
```

### Issue: "Users can access each other's data"
**Cause:** Missing `validateOwnResource` middleware  
**Fix:** Add to all /:userId routes
```javascript
router.get("/:userId/data", verifyToken, requireUser, 
  validateOwnResource({ paramName: "userId" }), 
  controller
);
```

---

## Testing

```javascript
describe("Security Middleware", () => {
  // Test verifyToken
  it("should reject missing token", async () => {
    const res = await request(app).get("/api/user/profile");
    expect(res.status).toBe(401);
  });

  // Test requireUser
  it("should reject ADMIN token on user endpoint", async () => {
    const token = jwt.sign({ sub: "id", role: "ADMIN" }, process.env.JWT_SECRET);
    const res = await request(app)
      .get("/api/user/profile")
      .set("Cookie", `accessToken=${token}`);
    expect(res.status).toBe(403);
  });

  // Test IDOR
  it("should prevent user from accessing other user's data", async () => {
    const userAToken = jwt.sign({ sub: "userA", role: "USER" }, process.env.JWT_SECRET);
    const res = await request(app)
      .get("/api/user/userB/profile")
      .set("Cookie", `accessToken=${userAToken}`);
    expect(res.status).toBe(403);
  });

  // Test rate limiting
  it("should block after max requests", async () => {
    for (let i = 0; i < 11; i++) {
      await request(app).post("/api/auth/login");
    }
    const res = await request(app).post("/api/auth/login");
    expect(res.status).toBe(429);
  });
});
```

---

## Files Created

| File | Purpose |
|------|---------|
| `authorizationSecure.js` | All middleware functions |
| `cookieConfig.js` | Cookie configuration helpers |
| `protectedRoutesExample.js` | Route protection patterns |
| `SECURITY_IMPLEMENTATION_GUIDE.md` | Implementation walkthrough |
| `ROUTE_REFACTORING_EXAMPLES.js` | Before/after examples |

---

## Summary

**Security Layers Implemented:**
1. ✅ Cryptographic JWT validation
2. ✅ Role-based access control (verified in middleware)
3. ✅ IDOR prevention (resource ownership checks)
4. ✅ XSS protection (httpOnly cookies)
5. ✅ CSRF protection (sameSite=strict cookies)
6. ✅ Brute force protection (rate limiting)
7. ✅ NoSQL injection prevention (input sanitization)
8. ✅ Account status verification (blocked check)
9. ✅ Security headers (MIME sniffing, clickjacking)
10. ✅ Information disclosure prevention (error handling)

**Result:**
Production-grade authorization system that prevents privilege escalation, never trusts frontend claims, and protects against common attacks.

