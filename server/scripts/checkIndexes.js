const mongoose = require("mongoose");
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

async function check() {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });
  const db = mongoose.connection.db;
  const collection = db.collection("contacts_v5");

  const indexes = await collection.indexes();
  console.log("=== Existing Indexes ===");
  for (const ix of indexes) {
    console.log(ix.name.padEnd(45) + JSON.stringify(ix.key));
  }
  console.log("\nTotal indexes:", indexes.length);

  // All desired indexes from model + createMongoIndexes.js
  const desired = [
    { key: { "_source.companyCountry": 1 } },
    { key: { "_source.companyCity": 1 } },
    { key: { "_source.companyName": 1 } },
    { key: { "_source.industry": 1 } },
    { key: { "_source.employeeCount": 1 } },
    { key: { "_source.emailStatus": 1 } },
    { key: { "_source.email": 1 } },
    { key: { "_source.firstName": 1 } },
    { key: { "_source.lastName": 1 } },
    { key: { "_source.companyCity": 1, "_source.companyState": 1, "_source.companyCountry": 1 } },
    { key: { "_source.seniority": 1 } },
    { key: { "_source.personGender": 1 } },
    { key: { "_source.technologies": 1 } },
    { key: { "_source.companyState": 1 } },
    { key: { "_source.title": 1 } },
    { key: { "_source.revenue": 1 } },
    { key: { "_source.foundedYear": 1 } },
    { key: { "_source.companyDomain": 1 } },
    { key: { "_source.linkedinUrl": 1 } },
    { key: { "_source.companyLinkedinUrl": 1 } },
    { key: { "_source.companyPostalCode": 1 } },
    { key: { "_source.postalCode": 1 } },
    { key: { "_source.website": 1 } },
    { key: { "_source.keywords": 1 } },
  ];

  const keyToName = {};
  for (const ix of indexes) {
    keyToName[JSON.stringify(ix.key)] = ix.name;
  }

  console.log("\n=== Status ===");
  let missing = 0;
  for (const d of desired) {
    const k = JSON.stringify(d.key);
    if (keyToName[k]) {
      console.log("  [EXISTS]".padEnd(12) + k);
    } else {
      console.log("  [MISSING]".padEnd(12) + k);
      missing++;
    }
  }

  if (missing === 0) {
    console.log("\nAll desired indexes exist. No index builds are pending.");
  } else {
    console.log(`\n${missing} index(es) still need to be created.`);
    console.log("Run: node server/scripts/createMongoIndexes.js");
  }

  await mongoose.disconnect();
}

check().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
