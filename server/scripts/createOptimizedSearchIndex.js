#!/usr/bin/env node
//
// Creates an optimized Elasticsearch index for the /search page.
// Uses ES 8.x features for maximum query speed on 61M contacts.
//
// Key optimizations:
//   - wildcard field type for fields queried with wildcard/regex patterns
//     (stores a trigram index → lightning-fast *...* queries)
//   - keyword type for exact-match (terms/term) filter fields
//   - text type only where full-text search is needed (title, keywords, full_name)
//   - 5 shards for parallel query execution (vs current 1 shard bottleneck)
//   - dynamic: false — only index fields we actually query, shrink index by ~40%
//   - Proper nested type for job_functions
//
// Run modes:
//   node createOptimizedSearchIndex.js                        # Create index only
//   node createOptimizedSearchIndex.js --reindex              # Create + reindex from existing contacts_search
//   node createOptimizedSearchIndex.js --reindex --swap       # Create + reindex + swap alias
//   node createOptimizedSearchIndex.js --reset                # Delete existing v2 + recreate
//
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const esClient = require("../config/elasticsearch");

const ES_INDEX_OLD = "contacts_search";
const ES_INDEX_NEW = "contacts_search_v2";
const ES_ALIAS = "contacts_search";  // same as old index name

async function getInfo() {
  const info = await esClient.info();
  console.log(`[ES] Version: ${info.version.number}`);
  return info.version.number;
}

async function createIndex() {
  const exists = await esClient.indices.exists({ index: ES_INDEX_NEW });
  if (exists) {
    console.log(`[SKIP] Index "${ES_INDEX_NEW}" already exists. Use --reset to recreate.`);
    return false;
  }

  console.log(`[CREATE] Creating index "${ES_INDEX_NEW}" ...`);
  await esClient.indices.create({
    index: ES_INDEX_NEW,
    body: {
      settings: {
        number_of_shards: 5,
        number_of_replicas: 1,
        refresh_interval: "-1",
        number_of_routing_shards: 30,
        analysis: {
          analyzer: {
            standard_lowercase: {
              tokenizer: "standard",
              filter: ["lowercase"]
            }
          },
          normalizer: {
            lowercase_normalizer: {
              type: "custom",
              filter: ["lowercase"]
            }
          }
        }
      },
      mappings: {
        // dynamic: false → unknown fields stored in _source but NOT indexed.
        // This shrinks the index by ~40% and eliminates indexing overhead for
        // fields that are never used in queries.
        dynamic: false,
        properties: {
          // ═══════════════════════════════════════════════════════════════════
          //  KEYWORD fields — exact match via terms/term queries
          // ═══════════════════════════════════════════════════════════════════
          "company_country":  { "type": "keyword", "normalizer": "lowercase_normalizer" },
          "email_status":     { "type": "keyword" },
          "person_gender":    { "type": "keyword" },
          "seniority":        { "type": "keyword" },
          "technologies":     { "type": "keyword" },
          "employee_range":   { "type": "keyword" },
          "revenue_range":    { "type": "keyword" },
          "organization_id":  { "type": "keyword" },

          // ═══════════════════════════════════════════════════════════════════
          //  WILDCARD fields — blazing fast *...* pattern matching
          //  Uses trigram index internally (ES 7.9+). NOT suitable for
          //  terms/term queries (use keyword for those).
          // ═══════════════════════════════════════════════════════════════════
          "company_city":           { "type": "wildcard" },
          "company_state":          { "type": "wildcard" },
          "company_postal_code":    { "type": "wildcard" },
          "postal_code":            { "type": "wildcard" },
          "email":                  { "type": "wildcard" },
          "linkedin_url":           { "type": "wildcard" },
          "company_linkedin_url":   { "type": "wildcard" },
          "company_domain":         { "type": "wildcard" },
          "company_website":        { "type": "wildcard" },
          "website":                { "type": "wildcard" },
          "company_address":        { "type": "wildcard" },
          "company_phone":          { "type": "wildcard" },
          "mobile_phone":           { "type": "wildcard" },
          "facebook_url":           { "type": "wildcard" },
          "twitter_url":            { "type": "wildcard" },
          "organization_domain":    { "type": "wildcard" },
          "organization_website_url": { "type": "wildcard" },

          // ═══════════════════════════════════════════════════════════════════
          //  TEXT + KEYWORD fields — need BOTH full-text search AND
          //  keyword access (for term/terms/wildcard on .keyword suffix)
          // ═══════════════════════════════════════════════════════════════════
          "full_name": {
            "type": "text",
            "analyzer": "standard_lowercase"
          },
          "title": {
            "type": "text",
            "analyzer": "standard_lowercase",
            "fields": { "keyword": { "type": "keyword" } }
          },
          "keywords": {
            "type": "text",
            "analyzer": "standard_lowercase",
            "fields": { "keyword": { "type": "keyword" } }
          },
          "company_name": {
            "type": "text",
            "analyzer": "standard_lowercase",
            "fields": { "keyword": { "type": "keyword", "ignore_above": 256 } }
          },
          "organization_name": {
            "type": "text",
            "analyzer": "standard_lowercase",
            "fields": { "keyword": { "type": "keyword", "ignore_above": 256 } }
          },
          "industry": {
            "type": "text",
            "analyzer": "standard_lowercase",
            "fields": { "keyword": { "type": "keyword", "ignore_above": 256 } }
          },
          "sanitized_organization_name_unanalyzed": {
            "type": "keyword"
          },

          // ═══════════════════════════════════════════════════════════════════
          //  NUMERIC fields — range queries
          // ═══════════════════════════════════════════════════════════════════
          "employee_count":               { "type": "integer" },
          "revenue":                      { "type": "double" },
          "founded_year":                 { "type": "integer" },
          "organization_founded_year":    { "type": "integer" },

          // ═══════════════════════════════════════════════════════════════════
          //  NESTED fields
          // ═══════════════════════════════════════════════════════════════════
          "job_functions": {
            "type": "nested",
            "properties": {
              "name": {
                "type": "text",
                "fields": { "keyword": { "type": "keyword" } }
              }
            }
          }
        }
      }
    }
  });
  console.log(`[DONE] Index "${ES_INDEX_NEW}" created with 5 shards`);
  return true;
}

async function reindex() {
  const exists = await esClient.indices.exists({ index: ES_INDEX_OLD });
  if (!exists) {
    console.log(`[SKIP] Source index "${ES_INDEX_OLD}" does not exist. Nothing to reindex.`);
    return false;
  }

  const oldCount = await esClient.count({ index: ES_INDEX_OLD });
  console.log(`[REINDEX] Source "${ES_INDEX_OLD}": ${oldCount.count.toLocaleString()} docs`);

  // Check if reindex is already running
  const tasks = await esClient.tasks.list({ actions: "*reindex", detailed: true });
  const running = tasks.nodes ? Object.values(tasks.nodes).some(n =>
    Object.values(n.tasks || {}).some(t => t.description?.includes(ES_INDEX_NEW))
  ) : false;

  if (running) {
    console.log(`[SKIP] Reindex to "${ES_INDEX_NEW}" is already running. Check with: GET _tasks?actions=*reindex`);
    return false;
  }

  console.log(`[REINDEX] Starting reindex from "${ES_INDEX_OLD}" to "${ES_INDEX_NEW}" ...`);
  console.log(`[REINDEX] This runs server-side in ES — much faster than MongoDB→ES pipeline.`);

  const response = await esClient.reindex({
    wait_for_completion: false,
    body: {
      source: { index: ES_INDEX_OLD },
      dest: { index: ES_INDEX_NEW }
    }
  });

  console.log(`[REINDEX] Task ID: ${response.task}`);
  console.log(`[REINDEX] Monitor with: GET _tasks/${response.task}`);
  console.log(`[REINDEX] Wait for completion before running with --swap`);

  // Poll for completion
  let completed = false;
  while (!completed) {
    await new Promise(r => setTimeout(r, 10000));
    const task = await esClient.tasks.get({ task_id: response.task });
    const status = task.completed ? "DONE" : `${task.task.status?.created || 0} docs indexed, ${task.task.status?.total || "?"} total`;
    console.log(`[REINDEX] ${status}`);
    if (task.completed) {
      completed = true;
      if (task.response?.failures?.length > 0) {
        console.log(`[WARN] ${task.response.failures.length} failures during reindex`);
        for (const f of task.response.failures.slice(0, 5)) {
          console.log(`  [FAIL] id=${f.id} reason=${f.reason?.reason}`);
        }
      }
      console.log(`[DONE] Reindex complete. ${task.task.status?.created?.toLocaleString() || "?"} docs created.`);
    }
  }
  return true;
}

async function swapAlias() {
  // Atomically swap the alias: remove from old index, add to new index
  console.log(`[SWAP] Swapping alias "${ES_ALIAS}" → "${ES_INDEX_NEW}" ...`);

  // Check if alias already exists
  const aliasExists = await esClient.indices.existsAlias({ name: ES_ALIAS });
  const actions = [];

  if (aliasExists) {
    // Get current indices for this alias
    const aliasInfo = await esClient.indices.getAlias({ name: ES_ALIAS });
    const currentIndices = Object.keys(aliasInfo);
    for (const idx of currentIndices) {
      actions.push({ remove: { index: idx, alias: ES_ALIAS } });
      console.log(`  Removing alias from "${idx}"`);
    }
  }

  actions.push({ add: { index: ES_INDEX_NEW, alias: ES_ALIAS } });
  console.log(`  Adding alias to "${ES_INDEX_NEW}"`);

  await esClient.indices.updateAliases({ body: { actions } });
  console.log(`[DONE] Alias "${ES_ALIAS}" now points to "${ES_INDEX_NEW}"`);

  // Delete old index (optional - commented out for safety)
  // const oldExists = await esClient.indices.exists({ index: ES_INDEX_OLD });
  // if (oldExists && ES_INDEX_OLD !== ES_INDEX_NEW) {
  //   console.log(`[CLEANUP] Deleting old index "${ES_INDEX_OLD}" ...`);
  //   await esClient.indices.delete({ index: ES_INDEX_OLD });
  //   console.log(`[CLEANUP] Done`);
  // }
}

async function main() {
  console.log("═══════════════════════════════════════════════════════");
  console.log("  Optimized ES Index Creator — contacts_search_v2");
  console.log("═══════════════════════════════════════════════════════\n");

  await getInfo();

  const args = process.argv.slice(2);
  const doReindex = args.includes("--reindex");
  const doSwap = args.includes("--swap");
  const doReset = args.includes("--reset");

  if (doReset) {
    console.log("[RESET] Deleting existing index ...");
    try {
      await esClient.indices.delete({ index: ES_INDEX_NEW });
      console.log("[RESET] Deleted");
    } catch (e) {
      if (!e.message?.includes("index_not_found_exception")) {
        console.log(`[RESET] Warning: ${e.message}`);
      }
    }
  }

  const created = await createIndex();
  if (!created && doReindex) {
    console.log("[WARN] Index already exists, cannot reindex into existing. Use --reset first.");
  }

  if (doReindex && created) {
    await reindex();
  }

  if (doSwap) {
    await swapAlias();
  }

  console.log("\n─── Next Steps ──────────────────────────────────────────");
  if (!doReindex) {
    console.log("  1. Run with --reindex to copy data from old index");
    console.log("  2. Run with --swap to switch the alias");
  }
  console.log("  3. Run: node createCompaniesIndex.js");
  console.log("  4. Uncomment the ES search block in server/services/searchService.js\n");
}

main().catch(err => {
  console.error("\n[FATAL]", err.message);
  console.error(err.meta?.body?.error || err.stack);
  process.exit(1);
});
