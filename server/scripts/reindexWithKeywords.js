#!/usr/bin/env node
/**
 * Reindex contacts_search to add .keyword subfields
 * This creates a new index with proper mapping, then reindexes all data
 * 
 * Run: node scripts/reindexWithKeywords.js
 */

require("dotenv").config();
const esClient = require("../config/elasticsearch");

const OLD_INDEX = "contacts_search";
const NEW_INDEX = "contacts_search_v2";
const ALIAS = "contacts_search";

async function reindexWithKeywords() {
  console.log("🔄 Starting reindex to add .keyword subfields...\n");

  try {
    // Step 1: Create new index with proper mapping
    console.log("📋 Step 1: Creating new index with keyword subfields...");
    
    await esClient.indices.create({
      index: NEW_INDEX,
      body: {
        settings: {
          number_of_shards: 5,
          number_of_replicas: 1,
          analysis: {
            analyzer: {
              standard_lowercase: {
                tokenizer: "standard",
                filter: ["lowercase"]
              }
            }
          }
        },
        mappings: {
          properties: {
            // Company fields with .keyword subfields
            organization_name: {
              type: "text",
              analyzer: "standard_lowercase",
              fields: {
                keyword: {
                  type: "keyword",
                  ignore_above: 256
                }
              }
            },
            company_name: {
              type: "text",
              analyzer: "standard_lowercase",
              fields: {
                keyword: {
                  type: "keyword",
                  ignore_above: 256
                }
              }
            },
            organization_domain: {
              type: "text",
              fields: {
                keyword: {
                  type: "keyword",
                  ignore_above: 256
                }
              }
            },
            organization_id: {
              type: "text",
              fields: {
                keyword: {
                  type: "keyword",
                  ignore_above: 256
                }
              }
            },
            // Copy other fields dynamically
            email: { type: "text", fields: { keyword: { type: "keyword" } } },
            website: { type: "text", fields: { keyword: { type: "keyword" } } },
            industry: { type: "text", fields: { keyword: { type: "keyword" } } },
            company_city: { type: "text", fields: { keyword: { type: "keyword" } } },
            company_state: { type: "text", fields: { keyword: { type: "keyword" } } },
            company_country: { type: "text", fields: { keyword: { type: "keyword" } } },
            // Keep all other fields as dynamic
          },
          dynamic_templates: [
            {
              strings_as_keywords: {
                match_mapping_type: "string",
                mapping: {
                  type: "text",
                  fields: {
                    keyword: {
                      type: "keyword",
                      ignore_above: 256
                    }
                  }
                }
              }
            }
          ]
        }
      }
    });
    
    console.log(`✅ Created ${NEW_INDEX} with keyword subfields\n`);

    // Step 2: Reindex data from old to new
    console.log("📦 Step 2: Reindexing data (this may take a while)...");
    
    const reindexResponse = await esClient.reindex({
      body: {
        source: {
          index: OLD_INDEX
        },
        dest: {
          index: NEW_INDEX
        }
      },
      wait_for_completion: false // Return task ID for async monitoring
    });

    const taskId = reindexResponse.task;
    console.log(`✅ Reindex started with task ID: ${taskId}`);
    console.log(`   Monitor with: curl -X GET "localhost:9200/_tasks/${taskId}"`);
    
    // Step 3: Wait for reindex to complete (poll every 10 seconds)
    console.log("\n⏳ Step 3: Waiting for reindex to complete...");
    
    let completed = false;
    let attempts = 0;
    const MAX_ATTEMPTS = 360; // 1 hour max
    
    while (!completed && attempts < MAX_ATTEMPTS) {
      await new Promise(resolve => setTimeout(resolve, 10000)); // 10 seconds
      attempts++;
      
      try {
        const taskStatus = await esClient.tasks.get({ task_id: taskId });
        
        if (taskStatus.completed) {
          completed = true;
          const total = taskStatus.task.status?.total || 0;
          const created = taskStatus.task.status?.created || 0;
          console.log(`   Progress: ${created.toLocaleString()} / ${total.toLocaleString()} docs`);
          console.log(`✅ Reindex completed!`);
        } else {
          const total = taskStatus.task.status?.total || 0;
          const created = taskStatus.task.status?.created || 0;
          if (attempts % 6 === 0) { // Log every minute
            console.log(`   Progress: ${created.toLocaleString()} / ${total.toLocaleString()} docs...`);
          }
        }
      } catch (err) {
        console.log(`   Could not check status: ${err.message}`);
      }
    }

    if (!completed) {
      console.log("⚠️  Reindex is still running in background. Check later with:");
      console.log(`   curl -X GET "localhost:9200/_tasks/${taskId}"`);
      return;
    }

    // Step 4: Verify document counts match
    console.log("\n🔍 Step 4: Verifying document counts...");
    
    const oldCount = await esClient.count({ index: OLD_INDEX });
    const newCount = await esClient.count({ index: NEW_INDEX });
    
    console.log(`   Old index (${OLD_INDEX}): ${oldCount.count.toLocaleString()} docs`);
    console.log(`   New index (${NEW_INDEX}): ${newCount.count.toLocaleString()} docs`);
    
    if (oldCount.count === newCount.count) {
      console.log("✅ Document counts match!\n");
    } else {
      console.log("⚠️  Document counts don't match - investigate before switching alias\n");
      return;
    }

    // Step 5: Switch alias (atomic operation)
    console.log("🔄 Step 5: Switching alias to new index...");
    
    // Check if alias exists
    try {
      const aliasInfo = await esClient.indices.getAlias({ name: ALIAS });
      const oldIndices = Object.keys(aliasInfo);
      
      // Remove alias from old indices and add to new
      await esClient.indices.updateAliases({
        body: {
          actions: [
            ...oldIndices.map(idx => ({ remove: { index: idx, alias: ALIAS } })),
            { add: { index: NEW_INDEX, alias: ALIAS } }
          ]
        }
      });
      
      console.log(`✅ Alias '${ALIAS}' now points to ${NEW_INDEX}`);
      console.log(`   Removed from: ${oldIndices.join(", ")}`);
    } catch (err) {
      // Alias doesn't exist, just add it
      await esClient.indices.putAlias({
        index: NEW_INDEX,
        name: ALIAS
      });
      console.log(`✅ Created alias '${ALIAS}' -> ${NEW_INDEX}`);
    }

    console.log("\n" + "=".repeat(60));
    console.log("🎉 Reindex complete!");
    console.log("\nNew index has .keyword subfields for:");
    console.log("  - organization_name.keyword");
    console.log("  - company_name.keyword");
    console.log("  - organization_domain.keyword");
    console.log("  - organization_id.keyword");
    console.log("\nYou can now use aggregations and exact-match filters.");
    console.log("\nTo rollback, switch alias back to old index:");
    console.log(`  curl -X POST "localhost:9200/_aliases" -d '{"actions":[{"remove":{"index":"${NEW_INDEX}","alias":"${ALIAS}"}},{"add":{"index":"${OLD_INDEX}","alias":"${ALIAS}"}}]}'`);
    
    // Optional: Delete old index (commented out for safety)
    console.log("\n⚠️  To delete old index after verification, run:");
    console.log(`  curl -X DELETE "localhost:9200/${OLD_INDEX}"`);

  } catch (error) {
    console.error("\n❌ Reindex failed:", error.message);
    if (error.meta?.body) {
      console.error("Details:", JSON.stringify(error.meta.body, null, 2));
    }
    process.exit(1);
  }
}

reindexWithKeywords();
