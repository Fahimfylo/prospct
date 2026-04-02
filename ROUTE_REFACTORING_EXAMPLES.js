/**
 * 🔒 ROUTE REFACTORING EXAMPLES
 * 
 * Before & After: Converting existing routes to production security
 * Use these patterns when refactoring all 18 route files
 */

const express = require("express");
const {
  verifyToken,
  requireAdmin,
  requireUser,
  validateOwnResource,
  rateLimit,
} = require("../middleware/authorizationSecure");

// ============================================
// ❌ BEFORE: Weak Security (OLD PATTERNS)
// ============================================

/**
 * BEFORE: User Routes (userRoutes.js)
 * 
 * Problems:
 * ✗ No explicit role validation (could let admin access)
 * ✗ authMiddleware doesn't prevent privilege escalation
 * ✗ No IDOR prevention on /:userId routes
 * ✗ No rate limiting on sensitive endpoints
 * ✗ Unknown token validation strength
 */
const BEFORE_userRoutes = () => {
  const router = express.Router();
  const authMiddleware = require("../middleware/authMiddleware");

  // Vulnerable: Could let ADMIN access user endpoints
  router.get("/profile", authMiddleware, (req, res) => {
    res.json({ message: "User profile" });
  });

  // Vulnerable: IDOR - any user can access any :userId
  router.get("/:userId/profile", authMiddleware, (req, res) => {
    const { userId } = req.params;
    // No check that userId === req.user.id
    // User A can access User B's data
    res.json({ userId, data: "private data" });
  });

  return router;
};

/**
 * BEFORE: Admin Routes (adminRoutes.js)
 * 
 * Problems:
 * ✗ No role validation (USER could access if JWT is valid)
 * ✗ Sensitive admin-only endpoints not protected
 * ✗ No rate limiting on critical operations
 * ✗ Can't prevent privilege escalation via JWT tampering
 */
const BEFORE_adminRoutes = () => {
  const router = express.Router();
  const authMiddleware = require("../middleware/authMiddleware");

  // Vulnerable: Just checks auth, not ADMIN role
  router.get("/users", authMiddleware, (req, res) => {
    res.json({ message: "All users" });
  });

  // Vulnerable: Critical operation, no protection beyond weak auth
  router.delete("/users/:userId", authMiddleware, (req, res) => {
    res.json({ message: "User deleted" });
  });

  return router;
};

// ============================================
// ✅ AFTER: Production Security (NEW PATTERNS)
// ============================================

/**
 * AFTER: User Routes (userRoutes.js)
 * 
 * Improvements:
 * ✓ Explicit requireUser middleware (blocks ADMIN)
 * ✓ Cryptographic token verification
 * ✓ IDOR prevention on /:userId routes
 * ✓ Rate limiting on email verification
 * ✓ Role validated in middleware + controller
 */
const AFTER_userRoutes = () => {
  const router = express.Router();

  /**
   * GET /api/user/profile
   * Get current user's profile
   * 🔐 Only USER role can access
   */
  router.get(
    "/profile",
    verifyToken, // Verify JWT signature, check account exists
    requireUser, // Check role === "USER" (blocks ADMIN)
    (req, res) => {
      // req.user = { id, role: "USER", email, isVerified }
      res.json({
        message: "User profile",
        id: req.user.id,
        email: req.user.email,
      });
    }
  );

  /**
   * PUT /api/user/profile
   * Update current user's profile
   * 🔐 Protected with token + role check
   */
  router.put(
    "/profile",
    verifyToken,
    requireUser,
    (req, res) => {
      // req.user.id is the account owner
      res.json({
        message: "Profile updated",
        userId: req.user.id,
      });
    }
  );

  /**
   * GET /api/user/:userId/profile
   * Get specific user's profile
   * 🔐 Prevents IDOR: Users can only access own profile
   * Users cannot access other users' profiles
   */
  router.get(
    "/:userId/profile",
    verifyToken,        // Verify JWT
    requireUser,        // Check role === "USER"
    validateOwnResource({
      paramName: "userId",
      allowAdmin: false, // Even admins use /admin/users/:userId
    }),
    (req, res) => {
      // Middleware guaranteed userId === req.user.id
      const { userId } = req.params;
      res.json({
        message: "User profile",
        userId,
        data: "private data",
      });
    }
  );

  /**
   * POST /api/user/verify-email
   * Verify email with OTP
   * 🔐 Rate limited to prevent email OTP spam
   */
  router.post(
    "/verify-email",
    rateLimit({
      maxRequests: 5,
      windowMs: 60 * 1000, // 5 attempts per minute
    }),
    verifyToken,
    requireUser,
    (req, res) => {
      res.json({ message: "Email verified" });
    }
  );

  /**
   * GET /api/user/saved-searches
   * Get user's saved searches
   * 🔐 USER role only
   */
  router.get(
    "/saved-searches",
    verifyToken,
    requireUser,
    (req, res) => {
      // Return searches for req.user.id
      res.json({
        message: "Saved searches",
        userId: req.user.id,
        searches: [],
      });
    }
  );

  /**
   * GET /api/user/subscriptions
   * Get user's subscriptions and billing info
   * 🔐 USER role only (admins use /admin/subscriptions)
   */
  router.get(
    "/subscriptions",
    verifyToken,
    requireUser,
    (req, res) => {
      res.json({
        message: "User subscriptions",
        userId: req.user.id,
        subscriptions: [],
      });
    }
  );

  return router;
};

/**
 * AFTER: Admin Routes (adminRoutes.js)
 * 
 * Improvements:
 * ✓ All routes require ADMIN role (no USER access)
 * ✓ Cryptographic token verification
 * ✓ Sensitive operations rate limited
 * ✓ Role mismatch logged as security event
 */
const AFTER_adminRoutes = () => {
  const router = express.Router();

  /**
   * GET /api/admin/users
   * List all user accounts
   * 🔐 Only ADMIN role can access
   */
  router.get(
    "/users",
    verifyToken, // Verify JWT, check account exists/not blocked
    requireAdmin, // Check role === "ADMIN" (blocks USER)
    (req, res) => {
      // req.user = { id, role: "ADMIN", email, isVerified }
      res.json({
        message: "All users",
        total: 1000,
        users: [],
      });
    }
  );

  /**
   * GET /api/admin/users/:userId
   * Get specific user details
   * 🔐 ADMIN role only
   * Note: No IDOR check (admins see all users)
   */
  router.get(
    "/users/:userId",
    verifyToken,
    requireAdmin,
    (req, res) => {
      // No validateOwnResource check
      // Admins can access any user
      res.json({
        message: "User details",
        userId: req.params.userId,
      });
    }
  );

  /**
   * PUT /api/admin/users/:userId
   * Update user details
   * 🔐 ADMIN role only
   */
  router.put(
    "/users/:userId",
    verifyToken,
    requireAdmin,
    (req, res) => {
      res.json({
        message: "User updated",
        userId: req.params.userId,
      });
    }
  );

  /**
   * DELETE /api/admin/users/:userId
   * Delete user account
   * 🔐 ADMIN role + Rate limited (critical operation)
   */
  router.delete(
    "/users/:userId",
    rateLimit({
      maxRequests: 10,
      windowMs: 60 * 60 * 1000, // 10 deletions per hour
    }),
    verifyToken,
    requireAdmin,
    (req, res) => {
      res.json({
        message: "User deleted",
        userId: req.params.userId,
      });
    }
  );

  /**
   * PUT /api/admin/users/:userId/block
   * Block user from accessing platform
   * 🔐 ADMIN role + Rate limited
   */
  router.put(
    "/users/:userId/block",
    rateLimit({ maxRequests: 20, windowMs: 60 * 60 * 1000 }),
    verifyToken,
    requireAdmin,
    (req, res) => {
      res.json({
        message: "User blocked",
        userId: req.params.userId,
        isBlocked: true,
      });
    }
  );

  /**
   * GET /api/admin/settings
   * Get system settings
   * 🔐 ADMIN role only (sensitive data)
   */
  router.get(
    "/settings",
    verifyToken,
    requireAdmin,
    (req, res) => {
      res.json({
        message: "System settings",
        settings: {},
      });
    }
  );

  /**
   * POST /api/admin/settings
   * Update system settings
   * 🔐 ADMIN role only (critical operation)
   */
  router.post(
    "/settings",
    verifyToken,
    requireAdmin,
    rateLimit({ maxRequests: 5, windowMs: 60 * 60 * 1000 }),
    (req, res) => {
      res.json({
        message: "Settings updated",
      });
    }
  );

  /**
   * GET /api/admin/audit-logs
   * View audit logs
   * 🔐 ADMIN role only (sensitive security data)
   */
  router.get(
    "/audit-logs",
    verifyToken,
    requireAdmin,
    (req, res) => {
      res.json({
        message: "Audit logs",
        logs: [],
      });
    }
  );

  /**
   * GET /api/admin/failed-logins
   * View failed login attempts
   * 🔐 ADMIN role only (security monitoring)
   */
  router.get(
    "/failed-logins",
    verifyToken,
    requireAdmin,
    (req, res) => {
      res.json({
        message: "Failed login attempts",
        attempts: [],
      });
    }
  );

  return router;
};

/**
 * AFTER: Subscription Routes (subscriptionRoutes.js)
 * 
 * Pattern: User can manage own subscription, Admin can manage all
 * Could be done with one route + role check, or separate endpoints
 */
const AFTER_subscriptionRoutes = () => {
  const router = express.Router();

  /**
   * GET /api/user/subscription
   * Get current user's subscription
   * 🔐 USER role only
   */
  router.get(
    "/",
    verifyToken,
    requireUser,
    (req, res) => {
      // Return subscription for req.user.id
      res.json({
        userId: req.user.id,
        plan: "pro",
        status: "active",
      });
    }
  );

  /**
   * POST /api/user/subscription/upgrade
   * Upgrade user's subscription
   * 🔐 USER role + Rate limited (payment operation)
   */
  router.post(
    "/upgrade",
    rateLimit({ maxRequests: 10, windowMs: 60 * 60 * 1000 }),
    verifyToken,
    requireUser,
    (req, res) => {
      res.json({
        message: "Subscription upgraded",
        userId: req.user.id,
      });
    }
  );

  /**
   * GET /api/admin/subscriptions
   * List all subscriptions
   * 🔐 ADMIN role only
   */
  router.get(
    "/all",
    verifyToken,
    requireAdmin,
    (req, res) => {
      res.json({
        message: "All subscriptions",
        subscriptions: [],
      });
    }
  );

  /**
   * GET /api/admin/subscriptions/:userId
   * Get user's subscription (admin view)
   * 🔐 ADMIN role only
   */
  router.get(
    "/user/:userId",
    verifyToken,
    requireAdmin,
    (req, res) => {
      res.json({
        userId: req.params.userId,
        subscription: {},
      });
    }
  );

  return router;
};

// ============================================
// 📊 COMPARISON TABLE
// ============================================

/**
 * SECURITY IMPROVEMENTS
 * 
 * Feature                  | BEFORE | AFTER
 * ────────────────────────┼────────┼──────────────
 * Role validation          | Weak   | Strong (requireAdmin/requireUser)
 * Token verification       | Basic  | Cryptographic (JWT signature + DB check)
 * IDOR prevention          | None   | validateOwnResource middleware
 * XSS protection           | No     | httpOnly cookies
 * CSRF protection          | No     | sameSite=strict cookies
 * Brute force protection   | No     | Rate limiting middleware
 * NoSQL injection prevent  | No     | Sanitization middleware
 * Account status check     | No     | verifyToken checks isBlocked
 * Security headers         | No     | securityHeaders middleware
 * Expired token handling   | Basic  | Enhanced with refresh logic
 * Unauthorized logging     | No     | Logged in requireAdmin/requireUser
 * 
 */

// ============================================
// 📋 FINAL IMPLEMENTATION CHECKLIST
// ============================================

/**
 * Step-by-step: Converting a route file
 * 
 * 1. Open existing route file (e.g., userRoutes.js)
 * 
 * 2. Replace imports:
 *    OLD: const authMiddleware = require("../middleware/authMiddleware");
 *    NEW: const { verifyToken, requireUser, requireAdmin, ... } = 
 *           require("../middleware/authorizationSecure");
 * 
 * 3. For each route:
 *    a. Identify target role (USER, ADMIN, or both)
 *    b. Add middleware in order:
 *       - verifyToken (always)
 *       - requireUser/requireAdmin (if role-specific)
 *       - validateOwnResource (if IDOR risk)
 *       - rateLimit (if sensitive operation)
 *    c. Update route body comments to document security
 * 
 * 4. Test:
 *    - Correct role can access endpoint
 *    - Wrong role gets 403 Forbidden
 *    - No token gets 401 Unauthorized
 *    - Rate limits work as expected
 *    - IDOR prevention works
 * 
 * 5. Review:
 *    - No password in response
 *    - No sensitive PII exposure
 *    - Error messages don't leak info
 *    - Logging includes security events
 */

module.exports = {
  BEFORE_userRoutes,
  BEFORE_adminRoutes,
  AFTER_userRoutes,
  AFTER_adminRoutes,
  AFTER_subscriptionRoutes,
};
