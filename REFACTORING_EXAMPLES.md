# Controller Refactoring Examples

This document shows how to refactor existing controllers to use the unified Account model.

---

## Pattern 1: Simple User Read

### User Controller - Before
```javascript
const User = require("../models/User");

const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    res.json({
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      company: user.company,
      credits: user.credits
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch profile" });
  }
};
```

### Refactored - After
```javascript
const Account = require("../models/Account");

const getProfile = async (req, res) => {
  try {
    // Middleware already verified role === "USER"
    const account = await Account.findById(req.user.id);
    
    if (!account) {
      return res.status(404).json({ message: "Account not found" });
    }
    
    res.json({
      email: account.email,
      firstName: account.firstName,
      lastName: account.lastName,
      company: account.company,
      credits: account.credits
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch profile" });
  }
};

module.exports = { getProfile };
```

**Key Changes**:
- ✅ Import Account instead of User
- ✅ Assume req.user.id is valid (middleware checked)
- ✅ No role validation needed (middleware enforces USER)
- ✅ Access user-specific fields directly (credits, company)

### Route
```javascript
// Before
const userController = require("../controllers/userController");
const authMiddleware = require("../middleware/authMiddleware");
router.get("/api/user/profile", authMiddleware, userController.getProfile);

// After
const userController = require("../controllers/userController");
const { userMiddleware } = require("../middleware/authMiddlewareUnified");
router.get("/api/user/profile", userMiddleware, userController.getProfile);
//                                  ↑ Explicit USER requirement
```

---

## Pattern 2: Admin-Only Operation

### Admin Controller - Before
```javascript
const Admin = require("../models/Admin");
const User = require("../models/User");

const listAllUsers = async (req, res) => {
  try {
    // No role validation - authMiddleware assumes admin
    const users = await User.find({}).select("-password");
    
    res.json({
      total: users.length,
      users: users
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to list users" });
  }
};
```

### Refactored - After
```javascript
const Account = require("../models/Account");

const listAllUsers = async (req, res) => {
  try {
    // Middleware already verified role === "ADMIN"
    // Find all USER accounts (exclude admins)
    const users = await Account.find({ role: "USER" }).select("-password");
    
    res.json({
      total: users.length,
      users: users
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to list users" });
  }
};

module.exports = { listAllUsers };
```

**Key Changes**:
- ✅ Import Account instead of Admin + User
- ✅ Query for role: "USER" (no need for User collection)
- ✅ Assume req.user.id is ADMIN (middleware checked)
- ✅ Still exclude passwords

### Route
```javascript
// Before
const adminController = require("../controllers/adminController");
const adminMiddleware = require("../middleware/adminMiddleware");
router.get("/api/admin/users", adminMiddleware, adminController.listAllUsers);

// After
const adminController = require("../controllers/adminController");
const { adminMiddleware } = require("../middleware/authMiddlewareUnified");
router.get("/api/admin/users", adminMiddleware, adminController.listAllUsers);
// Same route, same middleware, just from unified version
```

---

## Pattern 3: User Update with Validation

### User Controller - Before
```javascript
const User = require("../models/User");

const updateProfile = async (req, res) => {
  try {
    const { firstName, lastName, company, mobile } = req.body;
    
    // Validate inputs
    if (!firstName || !lastName) {
      return res.status(400).json({ message: "Name fields required" });
    }
    
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        firstName,
        lastName,
        company,
        mobile
      },
      { new: true }
    ).select("-password");
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    res.json({
      message: "Profile updated",
      user
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to update profile" });
  }
};
```

### Refactored - After
```javascript
const Account = require("../models/Account");

const updateProfile = async (req, res) => {
  try {
    const { firstName, lastName, company, mobile } = req.body;
    
    // Validate inputs
    if (!firstName || !lastName) {
      return res.status(400).json({ message: "Name fields required" });
    }
    
    // ✅ NEW: Verify account exists and is USER role
    const account = await Account.findById(req.user.id);
    if (!account || account.role !== "USER") {
      return res.status(403).json({ message: "Invalid account" });
    }
    
    // Update allowed fields only
    account.firstName = firstName;
    account.lastName = lastName;
    account.company = company;
    account.mobile = mobile;
    account.updatedAt = new Date(); // Automatic with middleware
    
    await account.save();
    
    res.json({
      message: "Profile updated",
      account: {
        id: account._id,
        email: account.email,
        firstName: account.firstName,
        lastName: account.lastName,
        company: account.company,
        mobile: account.mobile
      }
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to update profile" });
  }
};

module.exports = { updateProfile };
```

**Key Changes**:
- ✅ Verify account role (defense in depth)
- ✅ Use Account model instead of User
- ✅ Manually whitelist updatable fields (security best practice)
- ✅ Return relevant fields only

---

## Pattern 4: Credits Management (User-Only)

### User Controller - Before
```javascript
const User = require("../models/User");

const addEmailCredits = async (req, res) => {
  try {
    const { amount } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // Add credits up to max
    const newCurrent = Math.min(
      user.credits.emailCredits.current + amount,
      user.credits.emailCredits.max
    );
    
    user.credits.emailCredits.current = newCurrent;
    await user.save();
    
    res.json({
      message: "Credits added",
      credits: user.credits.emailCredits
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to add credits" });
  }
};
```

### Refactored - After
```javascript
const Account = require("../models/Account");

const addEmailCredits = async (req, res) => {
  try {
    const { amount } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }
    
    // ✅ Middleware already verified role === "USER"
    const account = await Account.findById(req.user.id);
    
    if (!account || account.role !== "USER") {
      return res.status(403).json({ message: "Credits only available to users" });
    }
    
    if (!account.credits) {
      return res.status(400).json({ message: "Account has no credits" });
    }
    
    // Add credits up to max
    const newCurrent = Math.min(
      account.credits.emailCredits.current + amount,
      account.credits.emailCredits.max
    );
    
    account.credits.emailCredits.current = newCurrent;
    await account.save();
    
    res.json({
      message: "Credits added",
      credits: account.credits.emailCredits
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to add credits" });
  }
};

module.exports = { addEmailCredits };
```

**Key Changes**:
- ✅ Use Account model
- ✅ Verify user role (defense in depth, even with middleware)
- ✅ Check credits object exists
- ✅ Same logic, unified model

---

## Pattern 5: OAuth Provider Linking (User-Only)

### User Controller - Before
```javascript
const User = require("../models/User");

const linkGoogleAccount = async (req, res) => {
  try {
    const { googleId } = req.body;
    
    if (!googleId) {
      return res.status(400).json({ message: "Google ID required" });
    }
    
    // Check if another user already has this googleId
    const existingUser = await User.findOne({ googleId });
    if (existingUser && existingUser._id.toString() !== req.user.id) {
      return res.status(400).json({ message: "Google ID already linked" });
    }
    
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { googleId },
      { new: true }
    );
    
    res.json({ message: "Google account linked", user });
  } catch (error) {
    res.status(500).json({ error: "Failed to link Google account" });
  }
};
```

### Refactored - After
```javascript
const Account = require("../models/Account");

const linkGoogleAccount = async (req, res) => {
  try {
    const { googleId } = req.body;
    
    if (!googleId) {
      return res.status(400).json({ message: "Google ID required" });
    }
    
    // ✅ Verify current account is USER (not ADMIN)
    const account = await Account.findById(req.user.id);
    if (!account || account.role !== "USER") {
      return res.status(403).json({ message: "Only users can link OAuth" });
    }
    
    // ✅ NEW: Check if admin has this googleId (prevent admin-user collision)
    const existingAdmin = await Account.findOne({
      googleId,
      role: "ADMIN"
    });
    if (existingAdmin) {
      return res.status(400).json({
        message: "Google ID already linked to an admin account"
      });
    }
    
    // Check if another user has this googleId
    const existingUser = await Account.findOne({
      googleId,
      role: "USER",
      _id: { $ne: req.user.id }
    });
    if (existingUser) {
      return res.status(400).json({
        message: "Google ID already linked to another account"
      });
    }
    
    account.googleId = googleId;
    account.provider = "google";
    await account.save();
    
    res.json({
      message: "Google account linked",
      account: {
        id: account._id,
        email: account.email,
        googleId: account.googleId
      }
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to link Google account" });
  }
};

module.exports = { linkGoogleAccount };
```

**Key Changes**:
- ✅ Use Account model for all queries
- ✅ Check uniqueness across BOTH roles (new requirement!)
- ✅ Prevent admin-user email/googleId collisions
- ✅ More robust validation

---

## Pattern 6: Admin User Management

### Admin Controller - Before
```javascript
const User = require("../models/User");

const blockUser = async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Only admins can call this (enforced by middleware)
    const user = await User.findByIdAndUpdate(
      userId,
      { isBlocked: true },
      { new: true }
    );
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    res.json({ message: "User blocked", user });
  } catch (error) {
    res.status(500).json({ error: "Failed to block user" });
  }
};
```

### Refactored - After
```javascript
const Account = require("../models/Account");

const blockUser = async (req, res) => {
  try {
    const { userId } = req.params;
    
    // ✅ Middleware already verified role === "ADMIN"
    
    // ✅ NEW: Verify target is a USER (not another admin)
    const account = await Account.findById(userId);
    if (!account) {
      return res.status(404).json({ message: "Account not found" });
    }
    
    if (account.role !== "USER") {
      return res.status(400).json({
        message: "Can only block user accounts, not admins"
      });
    }
    
    // Block the user
    account.isBlocked = true;
    await account.save();
    
    res.json({
      message: "User blocked",
      account: {
        id: account._id,
        email: account.email,
        isBlocked: account.isBlocked
      }
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to block user" });
  }
};

module.exports = { blockUser };
```

**Key Changes**:
- ✅ Use Account model
- ✅ Verify target account exists
- ✅ Verify target is USER role (admins exempt from user operations)
- ✅ More robust checks

---

## Pattern 7: Cross-Role Admin Write (User Update by Admin)

### Admin Controller - Before
```javascript
const User = require("../models/User");

const updateUserByAdmin = async (req, res) => {
  try {
    const { userId } = req.params;
    const { firstName, lastName, company } = req.body;
    
    // Only admins can call this
    const user = await User.findByIdAndUpdate(
      userId,
      {
        firstName,
        lastName,
        company
      },
      { new: true }
    );
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    res.json({ message: "User updated", user });
  } catch (error) {
    res.status(500).json({ error: "Failed to update user" });
  }
};
```

### Refactored - After
```javascript
const Account = require("../models/Account");

const updateUserByAdmin = async (req, res) => {
  try {
    const { userId } = req.params;
    const { firstName, lastName, company } = req.body;
    
    // ✅ Middleware already verified role === "ADMIN"
    
    // ✅ NEW: Verify target is USER (not admin or self)
    const account = await Account.findById(userId);
    if (!account) {
      return res.status(404).json({ message: "Account not found" });
    }
    
    if (account.role !== "USER") {
      return res.status(403).json({
        message: "Can only update user accounts"
      });
    }
    
    // Prevent admin self-modification
    if (account._id.toString() === req.user.id) {
      return res.status(400).json({
        message: "Cannot modify your own account as admin. Contact superadmin."
      });
    }
    
    // Update only allowed fields
    if (firstName) account.firstName = firstName;
    if (lastName) account.lastName = lastName;
    if (company) account.company = company;
    account.updatedAt = new Date();
    
    await account.save();
    
    res.json({
      message: "User updated",
      account: {
        id: account._id,
        email: account.email,
        firstName: account.firstName,
        lastName: account.lastName,
        company: account.company
      }
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to update user" });
  }
};

module.exports = { updateUserByAdmin };
```

**Key Changes**:
- ✅ Use Account model
- ✅ Verify target is USER role
- ✅ Prevent admin from modifying self (security)
- ✅ Whitelist updateable fields

---

## Common Refactoring Checklist

When refactoring any controller:

- [ ] Remove separate User/Admin imports
- [ ] Import Account instead
- [ ] Replace User.find/findById with Account.find/findById
- [ ] Replace Admin.find/findById with Account.find/findById
- [ ] Add role verification: `if (account.role !== "USER")` (when applicable)
- [ ] Update route to use correct middleware (userMiddleware vs adminMiddleware)
- [ ] Whitelist update fields (never accept `role` from request)
- [ ] Update select() to exclude password consistently
- [ ] Test both successful and error cases
- [ ] Verify no hardcoded role assumptions
- [ ] Check for email uniqueness queries (now global!)

---

## Testing Templates

### User Endpoint Test
```javascript
describe("User Controller", () => {
  describe("GET /api/user/profile", () => {
    it("should return user profile when authenticated", async () => {
      const account = await Account.create({
        email: "user@test.com",
        password: hashedPassword,
        role: "USER",
        firstName: "John",
        lastName: "Doe",
        credits: {...}
      });
      
      const token = jwt.sign(
        { sub: account._id, role: "USER" },
        process.env.JWT_SECRET
      );
      
      const res = await request(app)
        .get("/api/user/profile")
        .set("Authorization", `Bearer ${token}`);
      
      expect(res.status).toBe(200);
      expect(res.body.email).toBe("user@test.com");
    });
    
    it("should reject ADMIN token", async () => {
      const adminToken = jwt.sign(
        { sub: "someAdminId", role: "ADMIN" },
        process.env.JWT_SECRET
      );
      
      const res = await request(app)
        .get("/api/user/profile")
        .set("Authorization", `Bearer ${adminToken}`);
      
      expect(res.status).toBe(403);
    });
  });
});
```

### Admin Endpoint Test
```javascript
describe("Admin Controller", () => {
  describe("GET /api/admin/users", () => {
    it("should list all users when admin authenticated", async () => {
      // Create USER accounts
      await Account.create([
        { email: "user1@test.com", role: "USER", ... },
        { email: "user2@test.com", role: "USER", ... }
      ]);
      
      const adminToken = jwt.sign(
        { sub: "someAdminId", role: "ADMIN" },
        process.env.JWT_SECRET
      );
      
      const res = await request(app)
        .get("/api/admin/users")
        .set("Authorization", `Bearer ${adminToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.users).toHaveLength(2);
      expect(res.body.users[0].role).toBe("USER");
    });
    
    it("should reject USER token", async () => {
      const userToken = jwt.sign(
        { sub: "someUserId", role: "USER" },
        process.env.JWT_SECRET
      );
      
      const res = await request(app)
        .get("/api/admin/users")
        .set("Authorization", `Bearer ${userToken}`);
      
      expect(res.status).toBe(403);
    });
  });
});
```

---

## Quick Reference

### Old → New Imports
```javascript
// OLD
const User = require("../models/User");
const Admin = require("../models/Admin");

// NEW
const Account = require("../models/Account");
```

### Old → New Queries
```javascript
// OLD
User.findOne({ email })
Admin.findOne({ email })

// NEW
Account.findOne({ email })
Account.findOne({ email, role: "USER" })
Account.findOne({ email, role: "ADMIN" })
```

### Old → New Updates
```javascript
// OLD
await User.findByIdAndUpdate(userId, { firstName }, { new: true })

// NEW
const account = await Account.findById(userId);
account.firstName = firstName;
await account.save(); // Updates updatedAt automatically
```

### Old → New Role Checks
```javascript
// OLD (in controller)
if (req.user.role !== "admin") return res.status(403);

// NEW (in middleware - better!)
const { adminMiddleware } = require("../middleware/authMiddlewareUnified");
router.post("/endpoint", adminMiddleware, controller.method);
```

