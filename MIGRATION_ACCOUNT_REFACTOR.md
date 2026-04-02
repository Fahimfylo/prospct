# Unified Account Model Refactor - Migration Strategy

## Overview

Convert from dual User/Admin collections to single Account collection with role-based access control.

**Current Architecture**: 2 separate collections (User, Admin) with separate login flows
**New Architecture**: 1 unified Account collection with role-based validation

---

## Phase 1: Data Preparation

### 1.1 Create Backup
```bash
# Backup existing collections before migration
mongodump --db prospct --collection users --out ./backups/
mongodump --db prospct --collection admins --out ./backups/
```

### 1.2 Audit Current Data
```javascript
// Count existing users and admins
const userCount = await User.countDocuments();
const adminCount = await Admin.countDocuments();
console.log(`Users: ${userCount}, Admins: ${adminCount}`);

// Check for email overlaps
const userEmails = await User.find({}, { email: 1 });
const adminEmails = await Admin.find({}, { email: 1 });
```

---

## Phase 2: Schema Changes

### 2.1 Create New Account Model
```javascript
// server/models/Account.js
// See "New Account Schema" section below
```

### 2.2 Keep Old Models (Temporary)
- Keep User.js and Admin.js for 2-3 versions
- Export both old and new models
- Use Feature flags for gradual migration

### 2.3 Add Migration Timestamp
```javascript
// Add to Account schema
migratedFrom: {
  type: String,
  enum: ["USER_COLLECTION", "ADMIN_COLLECTION", "NEW_SIGNUP"],
  default: "NEW_SIGNUP"
},
migratedAt: Date
```

---

## Phase 3: Data Migration Script

### 3.1 Migrate User Records
```javascript
// scripts/migrate-accounts.js
const User = require("../models/User");
const Admin = require("../models/Admin");
const Account = require("../models/Account");

const migrateUsers = async () => {
  const users = await User.find({});
  let count = 0;

  for (const user of users) {
    try {
      // Check if account already exists
      const existing = await Account.findOne({ email: user.email });
      if (existing) {
        console.log(`⚠️  Account already exists for ${user.email}, skipping`);
        continue;
      }

      const account = new Account({
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        mobile: user.mobile,
        password: user.password, // Already hashed
        profilePicture: user.profilePicture,
        role: "USER", // Convert "user" to "USER"
        provider: null,
        
        // User-specific fields
        company: user.company,
        countryCode: user.countryCode,
        googleId: user.googleId,
        telegramId: user.telegramId,
        linkedInId: user.linkedInId,
        credits: user.credits,
        plan: user.plan,
        subscription: user.subscription,
        isBlocked: user.isBlocked,
        isVerified: user.isVerified,
        verificationOTP: user.verificationOTP,
        otpExpires: user.otpExpires,
        
        // Migration tracking
        migratedFrom: "USER_COLLECTION",
        migratedAt: new Date(),
        originalUserId: user._id,
        createdAt: user.createdAt
      });

      await account.save();
      count++;

      if (count % 100 === 0) {
        console.log(`✅ Migrated ${count} users...`);
      }
    } catch (error) {
      console.error(`❌ Error migrating user ${user.email}:`, error.message);
    }
  }

  console.log(`✅ User migration complete: ${count} accounts created`);
};

const migrateAdmins = async () => {
  const admins = await Admin.find({});
  let count = 0;

  for (const admin of admins) {
    try {
      // Check if account already exists
      const existing = await Account.findOne({ email: admin.email });
      if (existing) {
        console.log(`⚠️  Account already exists for ${admin.email}, skipping`);
        continue;
      }

      const account = new Account({
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        mobile: admin.mobile,
        password: admin.password, // Already hashed
        profilePicture: admin.profilePicture,
        role: "ADMIN", // Convert "admin" to "ADMIN"
        provider: null,
        
        // Admin-specific defaults
        company: null,
        countryCode: "+1",
        googleId: null,
        telegramId: null,
        linkedInId: null,
        credits: null,
        plan: null,
        subscription: null,
        isBlocked: false,
        isVerified: true,
        verificationOTP: null,
        otpExpires: null,
        
        // Migration tracking
        migratedFrom: "ADMIN_COLLECTION",
        migratedAt: new Date(),
        originalAdminId: admin._id,
        createdAt: admin.createdAt
      });

      await account.save();
      count++;

      if (count % 10 === 0) {
        console.log(`✅ Migrated ${count} admins...`);
      }
    } catch (error) {
      console.error(`❌ Error migrating admin ${admin.email}:`, error.message);
    }
  }

  console.log(`✅ Admin migration complete: ${count} accounts created`);
};

const runMigration = async () => {
  console.log("🔄 Starting Account migration...");
  await migrateUsers();
  await migrateAdmins();
  console.log("✅ Migration complete!");
};

if (require.main === module) {
  const mongoose = require("mongoose");
  mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => runMigration())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { migrateUsers, migrateAdmins };
```

### 3.2 Run Migration in Stages

**Stage 1 - Development**:
```bash
node server/scripts/migrate-accounts.js
```

**Stage 2 - Staging**:
- Test with subset of data
- Verify all accounts created correctly
- Check email uniqueness

**Stage 3 - Production**:
- Schedule during low-traffic window
- Monitor migration progress
- Keep old collections active for 7 days (rollback safety)

---

## Phase 4: Controller Refactor

### 4.1 Update authController.js
- `/login` - accepts any role, validates password, checks role=USER
- `/admin-login` - accepts any role, validates password, checks role=ADMIN
- Single JWT system for both
- Single logout endpoint
- Social auth updated to use Account

### 4.2 Update Middleware
- `authMiddleware` - verify JWT, check role=USER
- `adminMiddleware` - verify JWT, check role=ADMIN
- No changes to validation logic itself

### 4.3 Update Routes
- Remove separate `/admin-login` endpoint creation
- Replace `/user/**` and `/admin/**` with unified endpoints
- Keep role validation in middleware

---

## Phase 5: Frontend Changes

### 5.1 Storage Unity (Recommend: Cookies)
**Current**:
- User: localStorage (accessToken)
- Admin: cookies (adminAccessToken)

**Unified**:
- Both: httpOnly cookies (accessToken)
- Payload includes role, frontend reads from JWT

### 5.2 Store Updates
```javascript
// Before: setIsLoggedIn, setIsAdminLoggedIn
// After: setIsLoggedIn, role derived from token

// Old:
if (role === "user") setIsLoggedIn(true);
if (role === "admin") setAdminIsLoggedIn(true);

// New:
setIsLoggedIn(true);
// role is in JWT, middleware handles validation
```

### 5.3 Check Auth
```javascript
// Before: two separate checks
// After: single check that returns role

const checkLoginStatus = async () => {
  const token = cookies.accessToken;
  if (!token) return;

  const decoded = jwt_decode(token);
  const role = decoded.role; // "USER" or "ADMIN"
  
  setIsLoggedIn(true);
  setUserRole(role);
};
```

---

## Phase 6: Rollback Plan

### If Migration Fails
```javascript
// Keep User and Admin collections intact
// Feature flag to switch between old and new models

if (process.env.USE_ACCOUNT_MODEL === "true") {
  const Account = require("../models/Account");
  // Use Account for all operations
} else {
  const User = require("../models/User");
  const Admin = require("../models/Admin");
  // Fall back to dual system
}
```

### Instant Rollback
1. Set `USE_ACCOUNT_MODEL=false` in `.env`
2. Redeploy
3. Users still logged in with old tokens continue to work
4. New logins use old system
5. Investigate issue with Account model

---

## Phase 7: Validation Checklist

Before going live with Account model:

- [ ] All users migrated (count matches)
- [ ] All admins migrated (count matches)
- [ ] No duplicate emails across accounts
- [ ] Passwords still hash correctly (compare bcrypt hashes)
- [ ] OAuth IDs preserved (googleId, linkedInId, etc.)
- [ ] Credits preserved and functional
- [ ] Plan/Subscription references intact
- [ ] User login works with Account model
- [ ] Admin login works with Account model
- [ ] Social auth works
- [ ] Token refresh works
- [ ] Logout works
- [ ] Role validation works (USER can't access admin routes)
- [ ] Frontend storage unified (single cookie)
- [ ] Mobile auth still works
- [ ] All 18 route files updated and tested

---

## Phase 8: Cleanup (After 2 Weeks)

Once confident with Account model:

```bash
# Drop old collections
db.users.drop()
db.admins.drop()

# Remove migration tracking fields
db.accounts.updateMany({}, {
  $unset: {
    migratedFrom: "",
    migratedAt: "",
    originalUserId: "",
    originalAdminId: ""
  }
})

# Remove Feature flag code
# Remove User.js and Admin.js exports
# Remove old imports from all controllers
```

---

## Timeline Estimate

| Phase | Duration |
|-------|----------|
| 1. Data Preparation | 1-2 hours |
| 2. Schema & Models | 2-4 hours |
| 3. Migration Script Setup | 2-3 hours |
| 4. Controller Refactor | 4-6 hours |
| 5. Frontend Changes | 3-4 hours |
| 6. Testing (all flows) | 4-8 hours |
| 7. Staging Deployment | 2-3 hours |
| 8. Production Deployment | 2-3 hours |
| **Total** | **20-33 hours** |

---

## Version Versioning

- **v1.0.0** - Dual User/Admin system (current)
- **v1.1.0** - Feature flag support, Account model created, migration script
- **v1.2.0** - Account model as default, User/Admin deprecated
- **v2.0.0** - BREAKING: Remove User and Admin models, Account only

---

## Success Metrics

✅ Single Account collection with 2000+ records
✅ 100% password hash compatibility
✅ 100% OAuth provider preservation
✅ 0% login failure rate
✅ 0% duplicate email accounts
✅ Admin-only routes block USER role
✅ User-only routes block ADMIN role
✅ Token refresh works seamlessly
✅ Frontend uses single auth storage
