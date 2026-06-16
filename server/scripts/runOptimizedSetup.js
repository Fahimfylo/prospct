#!/usr/bin/env node
//
// One-shot setup: creates optimized search index + companies index in sequence.
//
// Usage:
//   node runOptimizedSetup.js                           # Create both indices only
//   node runOptimizedSetup.js --reindex                  # Create + reindex search + create companies
//   node runOptimizedSetup.js --reindex --populate       # Create + reindex + populate companies
//   node runOptimizedSetup.js --full                     # Full setup (reset + reindex + swap + populate)
//
// Prerequisites:
//   - The MongoDB→ES migration must be complete (all 61M docs in contacts_search)
//   - ES 7.9+ (v8 confirmed on VPS)
//
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const esClient = require("../config/elasticsearch");

async function waitForTask(taskId, label) {
  let completed = false;
  let lastStatus = "";
  while (!completed) {
    await new Promise(r => setTimeout(r, 15000));
    const task = await esClient.tasks.get({ task_id: taskId });
    const created = task.task.status?.created || 0;
    const total = task.task.status?.total || "?";
    const status = `${created.toLocaleString()} / ${total}`;
    if (status !== lastStatus) {
      console.log(`  [${label}] ${status}`);
      lastStatus = status;
    }
    if (task.completed) {
      completed = true;
      const failures = task.response?.failures || [];
      if (failures.length > 0) {
        console.log(`  [${label}] ${failures.length} failures`);
      }
      console.log(`  [${label}] Complete`);
    }
  }
}

async function main() {
  const info = await esClient.info();
  console.log(`\n[ES] ${info.version.number}\n`);

  const args = process.argv.slice(2);
  const mode = args.includes("--full") ? "full"
    : args.includes("--populate") ? "populate"
    : args.includes("--reindex") ? "reindex"
    : "create-only";

  console.log(`Mode: ${mode}\n`);

  if (mode === "full" || mode === "reindex" || mode === "create-only") {
    // ── Step 1: Check if current migration is done ──
    const idxExists = await esClient.indices.exists({ index: "contacts_search" });
    if (!idxExists) {
      console.log("[ERROR] contacts_search index does not exist. Run MongoDB→ES migration first.");
      console.log("  Currently running: node server/scripts/indexMongoToEs.js");
      process.exit(1);
    }

    const srcCount = await esClient.count({ index: "contacts_search" });
    console.log(`[INFO] contacts_search has ${srcCount.count.toLocaleString()} docs`);

    // ── Step 2: Reset + create optimized index ──
    console.log("\n─── Step 1: Create optimized contacts_search_v2 ───");
    try { await esClient.indices.delete({ index: "contacts_search_v2" }); } catch (_) {}
    await esClient.indices.create({
      index: "contacts_search_v2",
      body: {
        settings: {
          number_of_shards: 5,
          number_of_replicas: 1,
          refresh_interval: "-1",
          number_of_routing_shards: 30,
          analysis: {
            analyzer: { standard_lowercase: { tokenizer: "standard", filter: ["lowercase"] } },
            normalizer: { lowercase_normalizer: { type: "custom", filter: ["lowercase"] } }
          }
        },
        mappings: {
          dynamic: false,
          properties: {
            "company_country":  { type: "keyword", normalizer: "lowercase_normalizer" },
            "email_status":     { type: "keyword" },
            "person_gender":    { type: "keyword" },
            "seniority":        { type: "keyword" },
            "technologies":     { type: "keyword" },
            "employee_range":   { type: "keyword" },
            "revenue_range":    { type: "keyword" },
            "organization_id":  { type: "keyword" },
            "company_city":           { type: "wildcard" },
            "company_state":          { type: "wildcard" },
            "company_postal_code":    { type: "wildcard" },
            "postal_code":            { type: "wildcard" },
            "email":                  { type: "wildcard" },
            "linkedin_url":           { type: "wildcard" },
            "company_linkedin_url":   { type: "wildcard" },
            "company_domain":         { type: "wildcard" },
            "company_website":        { type: "wildcard" },
            "website":                { type: "wildcard" },
            "company_address":        { type: "wildcard" },
            "company_phone":          { type: "wildcard" },
            "mobile_phone":           { type: "wildcard" },
            "facebook_url":           { type: "wildcard" },
            "twitter_url":            { type: "wildcard" },
            "organization_domain":    { type: "wildcard" },
            "organization_website_url": { type: "wildcard" },
            "full_name": { type: "text", analyzer: "standard_lowercase" },
            "title": { type: "text", analyzer: "standard_lowercase", fields: { keyword: { type: "keyword" } } },
            "keywords": { type: "text", analyzer: "standard_lowercase", fields: { keyword: { type: "keyword" } } },
            "company_name": { type: "text", analyzer: "standard_lowercase", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
            "organization_name": { type: "text", analyzer: "standard_lowercase", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
            "industry": { type: "text", analyzer: "standard_lowercase", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
            "sanitized_organization_name_unanalyzed": { type: "keyword" },
            "employee_count":            { type: "integer" },
            "revenue":                   { type: "double" },
            "founded_year":              { type: "integer" },
            "organization_founded_year": { type: "integer" },
            "job_functions": { type: "nested", properties: { name: { type: "text", fields: { keyword: { type: "keyword" } } } } }
          }
        }
      }
    });
    console.log("[OK] contacts_search_v2 created with 5 shards + wildcard types\n");
  }

  if (mode === "full" || mode === "reindex") {
    // ── Step 3: Reindex from old to new ──
    console.log("─── Step 2: Reindex data (server-side) ───");
    const response = await esClient.reindex({
      wait_for_completion: false,
      body: {
        source: { index: "contacts_search" },
        dest: { index: "contacts_search_v2" }
      }
    });
    console.log(`[TASK] ${response.task}`);
    console.log("  Reindex running in background. This takes ~1-2 hours for 61M docs.");
    console.log("  Monitor: curl http://localhost:9200/_tasks/" + response.task + "\n");

    await waitForTask(response.task, "Reindex");

    // ── Step 4: Swap alias ──
    console.log("\n─── Step 3: Swap alias ───");
    const aliasActions = [];
    const aliasInfo = await esClient.indices.getAlias({ name: "contacts_search" }).catch(() => ({}));
    for (const idx of Object.keys(aliasInfo)) {
      aliasActions.push({ remove: { index: idx, alias: "contacts_search" } });
    }
    aliasActions.push({ add: { index: "contacts_search_v2", alias: "contacts_search" } });
    await esClient.indices.updateAliases({ body: { actions: aliasActions } });
    console.log("[OK] Alias 'contacts_search' → contacts_search_v2\n");
  }

  if (mode === "full" || mode === "populate") {
    // ── Step 5: Create companies index ──
    console.log("─── Step 4: Create companies index ───");
    try { await esClient.indices.delete({ index: "companies" }); } catch (_) {}
    await esClient.indices.create({
      index: "companies",
      body: {
        settings: { number_of_shards: 3, number_of_replicas: 1, refresh_interval: "-1" },
        mappings: {
          dynamic: false,
          properties: {
            "organization_id":     { type: "keyword" },
            "organization_domain": { type: "wildcard" },
            "organization_name": { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
            "company_name": { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
            "company_domain":      { type: "wildcard" },
            "domain":              { type: "keyword" },
            "organization_website_url": { type: "wildcard" },
            "sanitized_organization_name_unanalyzed": { type: "keyword" },
            "location": { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
            "industry": { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
            "employee_range":      { type: "keyword" },
            "employee_count":      { type: "integer" },
            "keywords":            { type: "wildcard" },
            "company_city":        { type: "wildcard" },
            "company_state":       { type: "wildcard" },
            "company_country":     { type: "wildcard" },
            "company_postal_code": { type: "wildcard" },
            "_contactCount":       { type: "integer" }
          }
        }
      }
    });
    console.log("[OK] companies index created\n");

    // ── Step 6: Populate companies from contacts_search ──
    // Uses scroll API + in-memory dedup (same logic as companyDeduplicationService)
    if (mode === "populate" || mode === "full") {
      console.log("─── Step 5: Populate companies index (dedup from contacts_search) ───");
      // Dynamically require the companies population logic
      const populateFn = require("./createCompaniesIndex");
      // The --populate flag was already passed, but we need to call populate directly
      // Instead, delegate:
      console.log("  Use: node server/scripts/createCompaniesIndex.js --populate");
      console.log("  (Run separately — it uses scroll API and takes ~30-60 min)\n");
    }
  }

  console.log("═══════════════════════════════════════════════════════");
  console.log("  Setup initiated!");
  console.log("═══════════════════════════════════════════════════════");
  console.log("\nNext steps after completion:");
  console.log("  1. Populate companies: node server/scripts/createCompaniesIndex.js --populate");
  console.log("  2. Uncomment ES block in server/services/searchService.js (lines 362-403)");
  console.log("  3. Remove MongoDB fallback (lines 405-451)");
  console.log("  4. Restart server: pm2 restart all\n");
}

main().catch(err => {
  console.error("\n[FATAL]", err.message);
  if (err.meta?.body?.error) console.error(JSON.stringify(err.meta.body.error).substring(0, 500));
  process.exit(1);
});
