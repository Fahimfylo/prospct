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

  try {
    // Step 1: Create new index with proper mapping
    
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
    

    // Step 2: Reindex data from old to new
    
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
    
    // Step 3: Wait for reindex to complete (poll every 10 seconds)
    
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
        } else {
          const total = taskStatus.task.status?.total || 0;
          const created = taskStatus.task.status?.created || 0;
          if (attempts % 6 === 0) { // Log every minute
          }
        }
      } catch (err) {
      }
    }

    if (!completed) {
      return;
    }

    // Step 4: Verify document counts match
    
    const oldCount = await esClient.count({ index: OLD_INDEX });
    const newCount = await esClient.count({ index: NEW_INDEX });
    
    
    if (oldCount.count === newCount.count) {
    } else {
      return;
    }

    // Step 5: Switch alias (atomic operation)
    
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
      
    } catch (err) {
      // Alias doesn't exist, just add it
      await esClient.indices.putAlias({
        index: NEW_INDEX,
        name: ALIAS
      });
    }

    
    // Optional: Delete old index (commented out for safety)

  } catch (error) {
    console.error("\n❌ Reindex failed:", error.message);
    if (error.meta?.body) {
      console.error("Details:", JSON.stringify(error.meta.body, null, 2));
    }
    process.exit(1);
  }
}

reindexWithKeywords();
