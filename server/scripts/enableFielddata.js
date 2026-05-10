#!/usr/bin/env node
/**
 * Enable fielddata on organization_name and company_name
 * Run: node scripts/enableFielddata.js
 */

require("dotenv").config();
const esClient = require("../config/elasticsearch");

async function enableFielddata() {
  console.log("Enabling fielddata for company name fields...\n");

  try {
    // Enable fielddata on organization_name
    try {
      await esClient.indices.putMapping({
        index: "contacts_search",
        body: {
          properties: {
            organization_name: {
              type: "text",
              fielddata: true
            }
          }
        }
      });
      console.log("✅ Enabled fielddata on organization_name");
    } catch (err) {
      console.log("❌ Failed to enable fielddata on organization_name:", err.message.split("\n")[0]);
    }

    // Enable fielddata on company_name
    try {
      await esClient.indices.putMapping({
        index: "contacts_search",
        body: {
          properties: {
            company_name: {
              type: "text",
              fielddata: true
            }
          }
        }
      });
      console.log("✅ Enabled fielddata on company_name");
    } catch (err) {
      console.log("❌ Failed to enable fielddata on company_name:", err.message.split("\n")[0]);
    }

    console.log("\n⚠️  Note: Fielddata uses significant memory. Consider reindexing with .keyword subfields for production.");
    
  } catch (error) {
    console.error("Error:", error.message);
  }
}

enableFielddata();
