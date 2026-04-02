/**
 * 🧹 NUCLEAR CLEANUP: Remove ALL unverified accounts (IMMEDIATE)
 * 
 * ⚠️ WARNING: This script IMMEDIATELY deletes ALL unverified accounts
 * regardless of when they were created. Use with caution!
 * 
 * Use when:
 * - You want to clean up all failed registration attempts NOW
 * - You need a fresh start with email verification
 * - Testing and development cleanup
 * 
 * Usage: node scripts/cleanupAllOrphanedAccounts.js
 */

require("dotenv").config();
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/prospct");
    console.log("✅ MongoDB connected");
  } catch (error) {
    console.error("❌ MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

const cleanupAllUnverified = async () => {
  try {
    const Account = require("../models/Account");
    const User = require("../models/User");
    const Subscription = require("../models/Subscription");

    let totalDeleted = 0;

    // ======================================
    // 1️⃣ Clean Account model - ALL unverified
    // ======================================
    console.log("\n⚠️  Scanning Account model for ALL unverified accounts...");
    
    const unverifiedAccounts = await Account.find({
      isVerified: false,
    });

    if (unverifiedAccounts.length === 0) {
      console.log("   ✅ No unverified accounts found");
    } else {
      console.log(`   🗑️  Found ${unverifiedAccounts.length} unverified account(s):`);
      
      for (const account of unverifiedAccounts) {
        console.log(`      - ${account.email} (created: ${account.createdAt})`);
        
        // Delete associated subscription
        if (account.subscription) {
          await Subscription.findByIdAndDelete(account.subscription);
        }
        
        // Delete account
        await Account.findByIdAndDelete(account._id);
      }
      
      console.log(`   ✓ Deleted ${unverifiedAccounts.length} account(s)`);
      totalDeleted += unverifiedAccounts.length;
    }

    // ======================================
    // 2️⃣ Info about User model
    // ======================================
    console.log("\n📝 User model (legacy):");
    const userCount = await User.countDocuments();
    console.log(`   Total users in User collection: ${userCount}`);
    console.log(`   👉 Run custom queries if you need to delete specific users`);

    // ======================================
    // Summary
    // ======================================
    console.log(`\n✅ Cleanup complete: Deleted ${totalDeleted} unverified account(s)\n`);
    
  } catch (error) {
    console.error("❌ Cleanup error:", error.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log("📴 MongoDB disconnected\n");
  }
};

// Run cleanup with warning
console.log(`
╔════════════════════════════════════════════════════════════╗
║  🧹 NUCLEAR CLEANUP: Deleting ALL unverified accounts     ║
║  ⚠️  This will immediately delete ALL failed registrations  ║
║  Press Ctrl+C to cancel (within 3 seconds!)                ║
╚════════════════════════════════════════════════════════════╝
`);

setTimeout(() => {
  connectDB().then(cleanupAllUnverified);
}, 3000);
