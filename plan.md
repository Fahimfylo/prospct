# Credit Management System Audit Report

## 1. Executive Summary

This comprehensive audit of the Credit Management System identified **2 Critical vulnerabilities**, **1 High vulnerability**, and **2 Medium vulnerabilities**, primarily centered around race conditions, input validation, and database consistency. 

The current implementation pools "Free Daily Credits" and "Purchased Credits" into a single `current` value without distinguishing them, making proper expiry and rollover policies impossible to enforce without data loss.

---

## 2. List of Vulnerabilities

### A. Atomicity & Race Conditions (Time-Of-Check to Time-Of-Use)
- **Severity**: **CRITICAL**
- **Location**: `server/controllers/creditController.js` (Lines 20-49)
- **Description**: The code processes deductions in three non-atomic steps:
  1. `const user = await User.findOne(...)`
  2. `if (currentCredits < quantity)` inside Node.js memory
  3. `await User.findOneAndUpdate({ _id: userId }, { $inc: updateFields })`
- **Exploit**: If a user double-clicks rapidly and sends two requests simultaneously, both threads query the DB and see the user has `1` credit. Both threads pass the validation check and sequentially decrement the balance by `1`. The final database balance becomes `-1`, allowing a double-spend of a previously single credit.

### B. Validation Logic (Negative Balance Exploit)
- **Severity**: **CRITICAL**
- **Location**: `server/controllers/creditController.js` (Lines 8-49)
- **Description**: The `deductCredits` endpoint extracts `quantity` from `req.body` but fails to appropriately type-check or validate that it is a positive integer > 0. 
- **Exploit**: An attacker can pass a negative value (e.g., `quantity: -100`). The constraint `if (currentCredits < -100)` bypasses naturally. The update logic `$inc: { "credits.emailCredits.current": -(-100) }` executes, which mathematically **adds** 100 free credits to the user's account.

### C. Free vs. Paid Credit Schema Ambiguity
- **Severity**: **HIGH**
- **Location**: `server/models/User.js`
- **Description**: The schema defines `current: Number` and `max: Number`. There is no segregation between a daily replenished free credit and a permanent purchased credit.
- **Exploit**: If free daily credits expire at midnight, any cron job (e.g., `server/utils/addCredits.js` which does a blunt `$set` operation overriding balances) traversing the user base will inevitably wipe out legally purchased, non-expiring balances because they are indistinguishably pooled.

### D. Database Consistency (Lack of ACID Transactions)
- **Severity**: **MEDIUM**
- **Location**: `server/services/transactionService.js` & `server/services/userService.js`
- **Description**: Operations like `applyTransactionBenefits` update multiple models simultaneously via `.save()` and `manageUserSubscription()`.
- **Exploit**: If `upgradeUserCredits` succeeds but a subsequent database constraint or network timeout fails the operation midway, the system is left in a partially updated state, causing desynchronization between payment records, plans, and user states. If a downstream service fails, the deducted or upgraded credits are not rolled back.

### E. Schema Integrity & Precision
- **Severity**: **MEDIUM**
- **Location**: `server/models/User.js`
- **Description**: The `credits` fields rely on the standard JavaScript `Number` type. While this works fine up to \(2^{53}-1\), there are no database-level restrictions (like `min: 0`) enforcing invariants. 
- **Exploit**: Any logic error or unvalidated API endpoint can force the balance below zero at the data-persistence layer. 

---

## 3. Refactored Code Snippets

### Secure Atomic Credit Deduction
Refactored `deductCredits` using atomic `findOneAndUpdate` queries, strict parameter validation, and running validators.

```javascript
// server/controllers/creditController.js
const User = require("../models/User");

const creditsController = {
  deductCredits: async (req, res) => {
    const userId = req.user.userId;

    try {
      let { type, quantity = 1 } = req.body;

      // 1. Validations: Prevent Negative Balance Exploit
      quantity = parseInt(quantity, 10);
      if (!userId || !type || isNaN(quantity) || quantity <= 0) {
        return res.status(400).json({ message: "Invalid parameters. Quantity must be a positive integer." });
      }

      const validTypes = ["email", "phone", "export", "verification"];
      if (!validTypes.includes(type)) {
        return res.status(400).json({ error: "Invalid credit type" });
      }

      // 2. ATOMIC OPERATION: Check balance and decrement in a single database command.
      const incField = `credits.${type}Credits.current`;
      
      const user = await User.findOneAndUpdate(
        { 
          _id: userId,
          [incField]: { $gte: quantity } // Condition: Database guarantees balance doesn't drop below 0
        },
        { 
          $inc: { [incField]: -quantity }
        },
        { 
          new: true, // Return the updated document
          runValidators: true // Enforce schema rules (like 'min: 0')
        }
      );

      // 3. Handle Race Conditions / Insufficient Funds robustly
      if (!user) {
        // Did it fail because the user doesn't exist, or because of insufficient funds?
        const existingUser = await User.findById(userId).select(`credits.${type}Credits`);
        if (!existingUser) return res.status(404).json({ message: "User not found" });

        return res.status(400).json({ 
          message: "Insufficient credits or concurrent transaction blocked.",
          details: { requested: quantity, available: existingUser.credits[`${type}Credits`].current }
        });
      }

      // 4. (Optional) Record transaction in Ledger here
      // await CreditLedger.create({ ... })

      res.status(200).json({ 
        message: "Credits deducted successfully", 
        remaining: user.credits[`${type}Credits`].current 
      });

    } catch (error) {
      console.error("[CREDIT DEDUCTION ERROR]", error);
      res.status(500).json({ error: "Something went wrong during credit deduction." });
    }
  }
};

module.exports = creditsController;
```

### Applying Schema Validators
Update `server/models/User.js`. Add `min` validators to prevent any unhandled logic bugs from forcing a negative balance into the database. Alternatively, use `mongoose.Decimal128` if supporting fractional credits.

```javascript
// Modification for server/models/User.js
emailCredits: {
  current: {
    type: Number, // Consider Decimal128 if handling fractions, otherwise Number is fine for integers
    default: 100,
    min: [0, "Credit balance cannot be negative"],
    validate: {
      validator: Number.isInteger,
      message: "{VALUE} is not an integer value"
    }
  },
  max: {
    type: Number,
    default: 100,
  },
}
```

---

## 4. Suggestions for the Credit Management System

### A. Separation of Free and Paid Balances
To resolve the pooling issue (where free daily resets wipe purchased credits), separate `current` into two explicit fields:

```javascript
emailCredits: {
  freeBalance: { type: Number, default: 100, min: 0 }, // Resets daily/monthly
  purchasedBalance: { type: Number, default: 0, min: 0 }, // Never expires, carries over forever
}
```

**Deduction Priority Strategy**:
Modify the API to deduct from `freeBalance` first. If `freeBalance` is insufficient, deduct the entire remainder from `purchasedBalance` atomically using complex `$expr` or staggered queries wrapped in a session.

### B. The Credit Ledger (Audit Log) Collection
Mutating balances directly without a log is an anti-pattern in FinTech. Adopting an **append-only ledger** provides undeniable proof for user disputes, manual reconciliation, and financial auditing.

**Proposed Schema (`CreditLedger.js`):**

```javascript
const mongoose = require("mongoose");

const creditLedgerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  creditType: { type: String, enum: ["EMAIL", "PHONE", "EXPORT", "VERIFICATION"], required: true },
  transactionType: { type: String, enum: ["DEDUCTION", "PURCHASE", "FREE_REFILL", "REFUND", "MANUAL_ADJUSTMENT"], required: true },
  amount: { type: Number, required: true }, // Negative integers for deductions, Positive for additions
  balanceAfter: { type: Number, required: true }, // The state of the balance exactly after this ledger entry
  referenceId: { type: String }, // e.g., the FastSpring tx_id, or the specific api feature feature code
  metadata: { type: mongoose.Schema.Types.Mixed }, // Arbitrary data like: "Exported 500 LinkedIn contacts"
  createdAt: { type: Date, default: Date.now, immutable: true }
});

module.exports = mongoose.model("CreditLedger", creditLedgerSchema);
```

### C. Integrating MongoDB Transactions (ACID)
For multi-document operations (such as processing a FastSpring payment webhook where a User schema is upgraded, a Subscription is tracked, and Credits are assigned), utilize MongoDB Transactions.

```javascript
// Example in server/services/transactionService.js
const session = await mongoose.startSession();
session.startTransaction();

try {
  // 1. Upgrade User Credits (pass session to the query)
  await User.findOneAndUpdate({ _id: userId }, { $inc: { ... } }, { session });
  
  // 2. Create Ledger Entry
  await CreditLedger.create([{ ... }], { session });
  
  // 3. Sync Subscription State
  await Subscription.create([{ ... }], { session });

  // 4. Commit all operations Atomically
  await session.commitTransaction();
} catch (error) {
  // Rollback everything if any operation fails
  await session.abortTransaction();
  throw error;
} finally {
  session.endSession();
}
```
