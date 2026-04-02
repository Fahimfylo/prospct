# Unified Account Model - Implementation Guide

## Quick Summary

| Aspect | Before (Dual) | After (Unified) |
|--------|---------------|-----------------|
| **Collections** | User + Admin | Account only |
| **Login Endpoints** | `/login` + `/admin-login` | `/login` + `/admin-login` (role-validated) |
| **Authorization** | authMiddleware vs adminMiddleware | Same + role check |
| **JWT Payload** | `{ userId, role }` | `{ sub: id, role }` |
| **Storage** | localStorage (user) + cookies (admin) | httpOnly cookies only |
| **OAuth** | Only for users | Only for users (no admin OAuth) |
| **Schema** | Separate User/Admin schemas | Single Account schema |

---

## Step-by-Step Implementation

### Step 1: Create Account Model
✅ **Done** - See `server/models/Account.js`

This unified schema includes:
- **Core Auth**: email, password, role (USER|ADMIN), provider
- **Profile**: firstName, lastName, mobile, profilePicture, company
- **OAuth Fields**: googleId, linkedInId, telegramId
- **User-Only Fields**: credits, plan, subscription, isVerified
- **Admin/User Agnostic**: isBlocked, OTP verification fields
- **Migration Tracking**: migratedFrom, migratedAt, original IDs

### Step 2: Create Unified Auth Controller
✅ **Done** - See `server/controllers/authControllerUnified.js`

Key changes:
```javascript
// Query by email (same for both roles)
const account = await Account.findOne({ email });

// Role validation at endpoint level
// /login → check account.role === "USER"
// /admin-login → check account.role === "ADMIN"

// OAuth always creates USER role
newAccount = new Account({
  // ... fields
  role: "USER", // Never "ADMIN"
  // ...
});

// Single JWT payload
const token = jwt.sign(
  { sub: account._id, role: account.role },
  process.env.JWT_SECRET,
  { expiresIn: "30d" }
);
```

### Step 3: Create Unified Middleware
✅ **Done** - See `server/middleware/authMiddlewareUnified.js`

Three middleware functions:
```javascript
// 1. Generic auth (any role)
authMiddleware(req, res, next) // checks: valid JWT

// 2. Admin-only
adminMiddleware(req, res, next) // checks: valid JWT + role === "ADMIN"

// 3. User-only
userMiddleware(req, res, next) // checks: valid JWT + role === "USER"

// 4. Optional auth (works for both logged in & anonymous)
optionalAuthMiddleware(req, res, next) // checks: JWT if provided, doesn't fail if missing
```

### Step 4: Update Routes
✅ **Template Done** - See `server/routes/authRoutesUnified.js`

Pattern:
```javascript
// Public routes - no middleware
router.post("/register", authController.registration);
router.post("/login", authController.login);
router.post("/admin-login", authController.adminLogin);

// Protected routes - add middleware
router.get("/verify-token", authMiddleware, authController.verifyToken);
router.post("/logout", authMiddleware, authController.logout);

// Admin-only routes
router.get("/admin/status", adminMiddleware, adminController.someAction);

// User-only routes
router.get("/user/profile", userMiddleware, userController.getProfile);
```

---

## Migration Steps

### Phase 1: Parallel Running (1-2 days)
Keep both systems working:
```javascript
// In server.js or app.js
const Account = require("./models/Account");
const User = require("./models/User");
const Admin = require("./models/Admin");

// Feature flag in .env
// USE_ACCOUNT_MODEL=false (initially)

// In controller:
if (process.env.USE_ACCOUNT_MODEL === "true") {
  const account = await Account.findOne({ email });
} else {
  const user = await User.findOne({ email });
  const admin = await Admin.findOne({ email });
}
```

### Phase 2: Run Migration Script
```bash
node server/scripts/migrate-accounts.js
```

This creates Account documents for all existing User and Admin records.

### Phase 3: Switch to Account Model
1. Update `.env` → `USE_ACCOUNT_MODEL=true`
2. Redeploy
3. Monitor for errors
4. Keep User/Admin collections for 7 days (rollback safety)

### Phase 4: Cleanup
```bash
# After 2 weeks of stable operation
db.users.drop()
db.admins.drop()

# Remove old imports and feature flag code
```

---

## Refactoring Each Controller

### User Controller Updates

**Before**:
```javascript
const User = require("../models/User");
const Admin = require("../models/Admin");

const getUser = async (req, res) => {
  const user = await User.findById(req.user.id);
  // or
  const admin = await Admin.findById(req.user.id);
};
```

**After**:
```javascript
const Account = require("../models/Account");

const getUser = async (req, res) => {
  const account = await Account.findById(req.user.id);
  
  // If endpoint is user-only, account.role === "USER"
  // If endpoint is admin-only, account.role === "ADMIN"
  // Middleware already validated this
};
```

### Pattern for User-Only Features

```javascript
// Old: specific to User collection
const updateUser = async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.user.id,
    req.body,
    { new: true }
  );
};

// New: works with Account, but only users call it
const updateAccount = async (req, res) => {
  // Middleware already checked: role === "USER"
  const account = await Account.findByIdAndUpdate(
    req.user.id,
    req.body,
    { new: true }
  );
};
```

### Routes Using Account Model

**Before**:
```javascript
const userRoutes = router => {
  router.get("/api/user", authMiddleware, userController.getUser);
  router.get("/api/admin/settings", adminMiddleware, adminController.getSettings);
};
```

**After**:
```javascript
const { authMiddleware, userMiddleware, adminMiddleware } = require("../middleware/authMiddlewareUnified");

router.get("/api/profile", userMiddleware, userController.getProfile);
router.get("/api/admin/settings", adminMiddleware, adminController.getSettings);
```

---

## Important Considerations

### 1. Credits & Subscription (User-Only)
```javascript
// Safe to assume for USER role
const addCredits = async (req, res) => {
  const account = await Account.findById(req.user.id);
  
  // Only USER accounts have credits
  account.credits.emailCredits.current += 100;
  await account.save();
};
```

### 2. OAuth (User-Only)
```javascript
// Admin accounts never have OAuth
const linkGoogle = async (req, res) => {
  const account = await Account.findById(req.user.id);
  
  // Verify no admin account with this googleId
  const existing = await Account.findOne({ 
    googleId: googleId,
    role: "ADMIN" 
  });
  
  if (existing) {
    return res.status(400).json({ message: "Google ID already linked to admin" });
  }
};
```

### 3. Admin-Specific Fields
```javascript
// Admin accounts won't have these, but check anyway
const getCredits = async (req, res) => {
  const account = await Account.findById(req.user.id);
  
  // Safe: USER accounts always have credits structure
  if (account.role === "USER") {
    return res.json(account.credits);
  } else {
    return res.json({ message: "Admin accounts don't have credits" });
  }
};
```

### 4. Email as Unique Identifier
```javascript
// Email is now the unique identifier across both roles
// Two people cannot have same email, even if one is admin

const findByEmail = async (email) => {
  return await Account.findOne({ email });
};

// This works for login endpoints:
// POST /login → finds account, checks role === "USER"
// POST /admin-login → finds account, checks role === "ADMIN"
```

---

## Frontend Changes (Simplified)

### Before (Dual System)
```javascript
// Two separate auth states
const { isLoggedIn, user } = useAuthStore(); // for users
const { isAdminLoggedIn, admin } = useAuthStore(); // for admins

// Two separate login calls
if (userLogin) call /api/auth/login;
if (adminLogin) call /api/auth/admin-login;

// Two separate storage
localStorage.setItem("accessToken", token); // user
Cookies.set("adminAccessToken", token); // admin
```

### After (Unified)
```javascript
// Single auth state
const { isLoggedIn, user, role } = useAuthStore();

// Two login endpoints (but same flow)
// /api/auth/login (role validated in backend)
// /api/auth/admin-login (role validated in backend)

// Single storage (httpOnly cookies)
// No frontend needs to manage token storage
// Middleware handles everything
```

### Storage Pattern
```javascript
// Token handling is now automatic
// Set by backend in Set-Cookie header
// Removed by backend on logout

// Frontend just needs:
const { role } = jwt_decode(token);

if (role === "USER") {
  navigate("/dashboard");
} else if (role === "ADMIN") {
  navigate("/admin");
}
```

---

## Testing Checklist

### Auth Endpoints
- [ ] POST /api/auth/register → creates Account with role=USER
- [ ] POST /api/auth/login → USER account only, rejects ADMIN
- [ ] POST /api/auth/admin-login → ADMIN account only, rejects USER
- [ ] POST /api/auth/google → creates USER, prevents ADMIN
- [ ] POST /api/auth/verify-token → returns valid token or new one
- [ ] POST /api/auth/logout → clears cookie

### Role Validation
- [ ] USER cannot access /admin/* routes (403)
- [ ] ADMIN cannot access /user/* routes (403)
- [ ] Both can access /api/account routes with own data
- [ ] JWT payload contains { sub, role }

### Data Integrity
- [ ] USER accounts have credits structure
- [ ] ADMIN accounts have null credits
- [ ] ADMIN accounts cannot have OAuth IDs
- [ ] USER accounts can have multiple OAuth providers linked
- [ ] No duplicate emails across roles

---

## Rollback Plan

If issues arise:

```javascript
// .env
USE_ACCOUNT_MODEL=false
```

Then:
1. Redeploy
2. Old User/Admin routes still active
3. User sessions continue to work
4. Investigate issue

Once fixed:
```javascript
USE_ACCOUNT_MODEL=true
```

---

## Files to Create/Modify

### New Files
- ✅ `server/models/Account.js`
- ✅ `server/controllers/authControllerUnified.js`
- ✅ `server/middleware/authMiddlewareUnified.js`
- ✅ `server/routes/authRoutesUnified.js`
- ✅ `server/scripts/migrate-accounts.js`

### Files to Update (in migration order)
1. `package.json` - no changes needed
2. `server.js` or `app.js` - import Account, add feature flag
3. `server/models/` - keep User.js and Admin.js for 2 weeks
4. All `server/controllers/` - gradually switch to Account queries
5. All `server/routes/` - update middleware imports
6. `client/src/store.js` - simplify to single auth state
7. `client/src/pages/Login.jsx` - use single endpoint
8. `client/src/pages/AdminLogin.jsx` - use single endpoint
9. `client/src/utils/` - simplify auth checking

---

## Timeline

| Task | Time | Status |
|------|------|--------|
| Create Account model | 1h | ✅ Done |
| Create unified controller | 3h | ✅ Done |
| Create unified middleware | 1h | ✅ Done |
| Create migration script | 2h | ✅ Done |
| Test locally | 4h | ⏳ To Do |
| Deploy to staging | 2h | ⏳ To Do |
| Run migration script | 1h | ⏳ To Do |
| Update all controllers | 6h | ⏳ To Do |
| Update all routes | 3h | ⏳ To Do |
| Update frontend | 4h | ⏳ To Do |
| Full testing | 8h | ⏳ To Do |
| Deploy to production | 2h | ⏳ To Do |
| **TOTAL** | **37h** | |

---

## Success Criteria

✅ All existing users and admins migrated
✅ No duplicate emails
✅ All passwords still valid (bcrypt compatibility)
✅ User login works with Account model
✅ Admin login works with Account model
✅ OAuth logins work
✅ Token refresh works
✅ Role-based route protection working
✅ Frontend uses single auth flow
✅ Logout clears tokens properly
✅ 0 authentication errors in production

