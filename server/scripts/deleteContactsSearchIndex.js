#!/usr/bin/env node
require("dotenv").config();
const esClient = require("../config/elasticsearch");

async function deleteIndex() {
  try {
    const exists = await esClient.indices.exists({ index: "contacts_search" });

    if (!exists) {
      console.log("Index 'contacts_search' does not exist. Nothing to delete.");
      process.exit(0);
    }

    const stats = await esClient.count({ index: "contacts_search" });
    console.log(`Found 'contacts_search' with ${stats.count} docs. Deleting...`);

    const result = await esClient.indices.delete({ index: "contacts_search" });

    if (result.acknowledged) {
      console.log("Successfully deleted 'contacts_search' index.");
    } else {
      console.error("Delete was not acknowledged.");
      process.exit(1);
    }
  } catch (error) {
    console.error("Failed to delete index:", error.message);
    process.exit(1);
  }
}

deleteIndex();
