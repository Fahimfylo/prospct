/**
 * Creates MongoDB indexes for the contacts_v5 collection.
 * Run with: node server/scripts/createIndexes.js
 *
 * All indexes use { background: true } so the collection stays available
 * during index builds. On 61M documents, this may take 30-60 minutes.
 */
const mongoose = require("mongoose");

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

async function createIndexes() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI not set in environment");
    process.exit(1);
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 30000,
    connectTimeoutMS: 30000,
    socketTimeoutMS: 3600000,
  });

  const db = mongoose.connection.db;
  const collection = db.collection("contacts_v5");

  const indexes = [
    { key: { "_source.companyCountry": 1 }, name: "src_companyCountry_1" },
    { key: { "_source.companyCity": 1 }, name: "src_companyCity_1" },
    { key: { "_source.companyName": 1 }, name: "src_companyName_1" },
    { key: { "_source.industry": 1 }, name: "src_industry_1" },
    { key: { "_source.employeeCount": 1 }, name: "src_employeeCount_1" },
    { key: { "_source.emailStatus": 1 }, name: "src_emailStatus_1" },
    { key: { "_source.email": 1 }, name: "src_email_1" },
    { key: { "_source.firstName": 1 }, name: "src_firstName_1" },
    { key: { "_source.lastName": 1 }, name: "src_lastName_1" },
    {
      key: { "_source.companyCity": 1, "_source.companyState": 1, "_source.companyCountry": 1 },
      name: "src_companyCity_companyState_companyCountry_1",
    },
  ];

  const existingIndexes = await collection.indexes();
  const keysToName = {};
  for (const ix of existingIndexes) {
    const keyStr = JSON.stringify(ix.key);
    keysToName[keyStr] = ix.name;
  }

  for (const idx of indexes) {
    const keyStr = JSON.stringify(idx.key);
    const existingName = keysToName[keyStr];
    if (existingName) {
      console.log(`Index on ${keyStr} already exists as "${existingName}", skipping`);
      continue;
    }
    console.log(`Creating index on ${keyStr}...`);
    await collection.createIndex(idx.key, {
      background: true,
      name: idx.name,
    });
    console.log(`  Done`);
  }

  console.log("\nAll indexes created. Run the following to verify:");
  console.log("  db.contacts_v5.getIndexes()");
  console.log("\nFor monitoring index build progress:");
  console.log('  db.currentOp({ $or: [{ op: "command", "command.createIndexes": { $exists: true } }] })');

  await mongoose.disconnect();
}

createIndexes().catch((err) => {
  console.error("Index creation failed:", err);
  process.exit(1);
});