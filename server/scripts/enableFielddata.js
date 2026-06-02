#!/usr/bin/env node
/**
 * Enable fielddata on organization_name and company_name
 * Run: node scripts/enableFielddata.js
 */

require("dotenv").config();
const esClient = require("../config/elasticsearch");

async function enableFielddata() {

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
    } catch (err) {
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
    } catch (err) {
    }

    
  } catch (error) {
    console.error("Error:", error.message);
  }
}

enableFielddata();
