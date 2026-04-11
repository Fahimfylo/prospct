/**
 * Cleanup Script: Remove old 'mobile' field from database
 * This script removes the deprecated 'mobile' field from all collections
 * 
 * Usage: node scripts/cleanupMobileField.js
 */

require("dotenv").config();
const mongoose = require("mongoose");

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error("❌ MONGODB_URI not found in .env file");
  process.exit(1);
}

const main = async () => {
  console.log("🚀 Starting Mobile Field Cleanup");
  console.log(`📅 Date: ${new Date().toISOString()}`);

  try {
    console.log("\n🔌 Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI);
    console.log("✅ Connected to MongoDB");

    const collections = ['users', 'accounts', 'admins', 'teams'];
    let totalRemoved = 0;

    for (const collection of collections) {
      console.log(`\n📦 Checking collection: ${collection}`);
      
      const result = await mongoose.connection.db.collection(collection).updateMany(
        { $or: [{ mobile: { $exists: true } }, { phone: { $exists: true } }] },
        { $unset: { mobile: "", phone: "" } }
      );

      if (result.modifiedCount > 0) {
        console.log(`   ✅ Removed mobile/phone from ${result.modifiedCount} documents`);
        totalRemoved += result.modifiedCount;
      } else {
        console.log(`   ✅ No mobile/phone fields found`);
      }
    }

    console.log(`\n${"=".repeat(60)}`);
    console.log(`🎉 CLEANUP COMPLETE`);
    console.log("=".repeat(60));
    console.log(`✅ Total documents cleaned: ${totalRemoved}`);
    console.log("\n✅ All mobile/phone fields removed from database!");

  } catch (error) {
    console.error("\n❌ Cleanup failed:", error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log("\n🔌 Database connection closed");
    process.exit(0);
  }
};

main();
