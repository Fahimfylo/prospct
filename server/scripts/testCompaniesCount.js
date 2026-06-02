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
  try {
    // Test 1: Elasticsearch count (fast)
    const esStats = await esClient.count({ index: "contacts_search" });

    // Test 2: UNIQUE companies using ES cardinality aggregation
    
    const startTime = Date.now();
    const esResult = await getESCompaniesCount();
    const duration = Date.now() - startTime;
    
    
    // Show sample companies
    if (esResult.sampleCompanies.length > 0) {
      esResult.sampleCompanies.slice(0, 10).forEach((c, i) => {
        const name = c.key || 'Unknown';
      });
    }

    // Connect to MongoDB only for saved companies
    await mongoose.connect(MONGODB_URI);

    // Test 3: Saved companies count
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
    

    // Summary

    // Verify API response format

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    console.error(error.stack);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

// Run if executed directly
if (require.main === module) {
  testCompaniesCount();
}

module.exports = { testCompaniesCount };
