#!/usr/bin/env node
//
// Creates MongoDB indexes for search filter fields on contacts_v5.
// Run once: node scripts/createMongoIndexes.js
// Each index is created in background (non-blocking).
//
// NOTE: With 61M documents, each index can take ~10-30 min.
// Run during low-traffic periods.
//
require("dotenv").config();
const mongoose = require("mongoose");

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const COLLECTION = "contacts_v5";
const INDEXES = [
  // ── Keyword exact-match fields (used with $in) ──────────────
  { key: { "_source.emailStatus": 1 }, name: "idx_emailStatus" },
  { key: { "_source.industry": 1 }, name: "idx_industry" },
  { key: { "_source.seniority": 1 }, name: "idx_seniority" },
  { key: { "_source.companyCountry": 1 }, name: "idx_companyCountry" },
  { key: { "_source.personGender": 1 }, name: "idx_personGender" },
  { key: { "_source.technologies": 1 }, name: "idx_technologies" },

  // ── Wildcard/prefix search fields (used with $regex) ────────
  { key: { "_source.companyName": 1 }, name: "idx_companyName" },
  { key: { "_source.firstName": 1 }, name: "idx_firstName" },
  { key: { "_source.lastName": 1 }, name: "idx_lastName" },
  { key: { "_source.email": 1 }, name: "idx_email" },
  { key: { "_source.companyCity": 1 }, name: "idx_companyCity" },
  { key: { "_source.companyState": 1 }, name: "idx_companyState" },
  { key: { "_source.title": 1 }, name: "idx_title" },

  // ── Range fields ────────────────────────────────────────────
  { key: { "_source.employeeCount": 1 }, name: "idx_employeeCount" },
  { key: { "_source.revenue": 1 }, name: "idx_revenue" },
  { key: { "_source.foundedYear": 1 }, name: "idx_foundedYear" },

  // ── Company fields used in domain/organization search ───────
  { key: { "_source.companyDomain": 1 }, name: "idx_companyDomain" },
  { key: { "_source.linkedinUrl": 1 }, name: "idx_linkedinUrl" },
  { key: { "_source.companyLinkedinUrl": 1 }, name: "idx_companyLinkedinUrl" },
];

async function run() {
  await mongoose.connect(MONGO_URI, {
    serverSelectionTimeoutMS: 60000,
    socketTimeoutMS: 86400000,
    connectTimeoutMS: 60000,
  });
  const coll = mongoose.connection.db.collection(COLLECTION);

  for (const idx of INDEXES) {
    const exists = await coll.indexExists(idx.name);
    if (exists) {
      console.log(`[SKIP] ${idx.name} already exists`);
      continue;
    }
    console.log(`[CREATE] ${idx.name} ...`);
    const start = Date.now();
    try {
      await coll.createIndex(idx.key, {
        name: idx.name,
        background: true,
      });
      console.log(`[DONE] ${idx.name} (${((Date.now() - start) / 1000).toFixed(1)}s)`);
    } catch (err) {
      console.error(`[FAIL] ${idx.name}: ${err.message}`);
    }
  }

  await mongoose.disconnect();
  console.log("[Complete] All indexes processed");
  process.exit(0);
}

run();
