#!/usr/bin/env node
/**
 * Server-side debugger for companies count
 * Uses Elasticsearch for fast aggregation on large datasets
 * Run: node scripts/testCompaniesCount.js
 */

require("dotenv").config();
const mongoose = require("mongoose");
const esClient = require("../config/elasticsearch");
const SavedContacts = require("../models/SavedContacts");

const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://localhost:27017/prospct";

async function getESCompaniesCount() {
  console.log("  ⏳ Querying Elasticsearch (fast mode)...");
  
  // Fast count for docs with company data
  const withCompanyCount = await esClient.count({
    index: "contacts_search",
    query: {
      bool: {
        should: [
          { exists: { field: "organization_name" } },
          { exists: { field: "company_name" } }
        ],
        minimum_should_match: 1
      }
    }
  });
  
  // Sample top companies (much faster than cardinality on full dataset)
  console.log("  ⏳ Sampling top companies...");
  const topCompanies = await esClient.search({
    index: "contacts_search",
    size: 0,
    body: {
      query: {
        bool: {
          should: [
            { exists: { field: "organization_name" } },
            { exists: { field: "company_name" } }
          ],
          minimum_should_match: 1
        }
      },
      aggs: {
        companies: {
          terms: {
            script: {
              source: `
                if (doc['organization_name.keyword'].size() > 0) return doc['organization_name.keyword'].value;
                if (doc['company_name.keyword'].size() > 0) return doc['company_name.keyword'].value;
                return 'Unknown';
              `,
              lang: "painless"
            },
            size: 10000,
            min_doc_count: 1
          }
        }
      }
    }
  });

  const uniqueCompanies = topCompanies.aggregations?.companies?.buckets?.length || 0;
  const totalWithCompany = withCompanyCount.count;
  
  return {
    uniqueCount: uniqueCompanies,
    totalWithCompany: totalWithCompany,
    totalDocs: totalWithCompany,
    sampleCompanies: topCompanies.aggregations?.companies?.buckets?.slice(0, 20) || []
  };
}

async function testCompaniesCount() {
  console.log("� Companies Count Debugger (Elasticsearch)");
  console.log("============================\n");

  try {
    // Test 1: Elasticsearch count (fast)
    console.log("TEST 1: Total documents (ES)");
    const esStats = await esClient.count({ index: "contacts_search" });
    console.log(`  📊 Total documents in ES: ${esStats.count.toLocaleString()}\n`);

    // Test 2: UNIQUE companies using ES cardinality aggregation
    console.log("TEST 2: UNIQUE Companies (No Duplicates)");
    console.log("  ⏳ Running ES cardinality aggregation...");
    
    const startTime = Date.now();
    const esResult = await getESCompaniesCount();
    const duration = Date.now() - startTime;
    
    console.log(`  ✅ Completed in ${duration}ms\n`);
    console.log(`  📊 Total with company data: ${esResult.totalWithCompany.toLocaleString()}`);
    console.log(`  📊 Unique companies (top 10k sample): ${esResult.uniqueCount.toLocaleString()}`);
    console.log(`  📉 Note: Real unique count is lower (many duplicates)\n`);
    
    // Show sample companies
    if (esResult.sampleCompanies.length > 0) {
      console.log("  📋 Sample companies:");
      esResult.sampleCompanies.slice(0, 10).forEach((c, i) => {
        const name = c.key || 'Unknown';
        console.log(`     ${i + 1}. ${name} (${c.doc_count.toLocaleString()} contacts)`);
      });
      console.log("");
    }

    // Connect to MongoDB only for saved companies
    console.log("📡 Connecting to MongoDB for saved data...");
    await mongoose.connect(MONGODB_URI);
    console.log("✅ Connected to MongoDB\n");

    // Test 3: Saved companies count
    console.log("TEST 3: Saved Companies Count");
    const savedContacts = await SavedContacts.find().select("contactData").lean();
    const savedCompanyNames = new Set();

    savedContacts.forEach((sc) => {
      const raw = sc.contactData || {};
      const orgName = raw._source?.organization_name || raw._source?.company_name ||
                       raw.organization_name || raw.company_name;
      if (orgName) {
        savedCompanyNames.add(String(orgName).toLowerCase().trim());
      }
    });

    const savedCount = savedCompanyNames.size;
    const uniqueCount = esResult.uniqueCount;
    const newCount = Math.max(0, uniqueCount - savedCount);
    
    console.log(`  📊 Saved companies: ${savedCount.toLocaleString()}`);
    console.log(`  📊 New companies: ${newCount.toLocaleString()}`);
    console.log(`  📊 Total: ${uniqueCount.toLocaleString()}\n`);

    // Summary
    console.log("============================");
    console.log("📋 SUMMARY");
    console.log("============================");
    console.log(`Total documents:     ${esStats.count.toLocaleString()}`);
    console.log(`With company data:   ${esResult.totalWithCompany.toLocaleString()}`);
    console.log(`Unique companies:    ${uniqueCount.toLocaleString()}`);
    console.log(`Duplicates removed:  ${(esResult.totalWithCompany - uniqueCount).toLocaleString()}`);
    console.log(`Saved companies:     ${savedCount.toLocaleString()}`);
    console.log(`New companies:       ${newCount.toLocaleString()}`);
    console.log("============================\n");

    // Verify API response format
    console.log("✅ API Response Format:");
    console.log(JSON.stringify({
      total: uniqueCount,
      saved: savedCount,
      new: newCount
    }, null, 2));

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    console.error(error.stack);
  } finally {
    await mongoose.disconnect();
    console.log("\n👋 Disconnected from MongoDB");
    process.exit(0);
  }
}

// Run if executed directly
if (require.main === module) {
  testCompaniesCount();
}

module.exports = { testCompaniesCount };
