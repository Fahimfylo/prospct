#!/usr/bin/env node
//
// Creates the "companies" Elasticsearch index and populates it with
// deduplicated company data from the contacts_search index.
//
// The "companies" index stores one document per unique company (deduplicated
// by organization_id > domain > name) and is used by the /companies page.
//
// Run modes:
//   node createCompaniesIndex.js                    # Create index only
//   node createCompaniesIndex.js --populate          # Create + populate from contacts_search
//   node createCompaniesIndex.js --populate --resume # Resume from last processed position
//
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const esClient = require("../config/elasticsearch");

const ES_SOURCE = "contacts_search";  // will use alias (points to v2 after swap)
const ES_TARGET = "companies";

async function createIndex() {
  const exists = await esClient.indices.exists({ index: ES_TARGET });
  if (exists) {
    console.log(`[SKIP] Index "${ES_TARGET}" already exists. Use --reset to recreate.`);
    return false;
  }

  console.log(`[CREATE] Creating index "${ES_TARGET}" ...`);
  await esClient.indices.create({
    index: ES_TARGET,
    body: {
      settings: {
        number_of_shards: 3,
        number_of_replicas: 1,
        refresh_interval: "-1",
        analysis: {
          normalizer: {
            lowercase_normalizer: {
              type: "custom",
              filter: ["lowercase"]
            }
          }
        }
      },
      mappings: {
        dynamic: false,
        properties: {
          // ── Company identifiers ──────────────────────────────────────────
          "organization_id":                { "type": "keyword" },
          "organization_domain":            { "type": "wildcard" },
          "organization_name": {
            "type": "text",
            "fields": { "keyword": { "type": "keyword", "ignore_above": 256 } }
          },
          "company_name": {
            "type": "text",
            "fields": { "keyword": { "type": "keyword", "ignore_above": 256 } }
          },
          "company_domain":                 { "type": "wildcard" },
          "domain":                         { "type": "keyword" },

          // ── Company metadata ─────────────────────────────────────────────
          "organization_website_url":       { "type": "wildcard" },
          "sanitized_organization_name_unanalyzed": { "type": "keyword" },

          // ── Filter fields ────────────────────────────────────────────────
          "location": {
            "type": "text",
            "fields": { "keyword": { "type": "keyword", "ignore_above": 256 } }
          },
          "industry": {
            "type": "text",
            "fields": { "keyword": { "type": "keyword", "ignore_above": 256 } }
          },
          "employee_range":                 { "type": "keyword" },
          "employee_count":                 { "type": "integer" },
          "keywords":                       { "type": "wildcard" },

          // ── Location fields ──────────────────────────────────────────────
          "company_city":                   { "type": "wildcard" },
          "company_state":                  { "type": "wildcard" },
          "company_country":                { "type": "wildcard" },
          "company_postal_code":            { "type": "wildcard" },

          // ── Contact count (how many contacts belong to this company) ─────
          "_contactCount":                  { "type": "integer" }
        }
      }
    }
  });
  console.log(`[DONE] Index "${ES_TARGET}" created`);
  return true;
}

function generateDedupKey(company) {
  // Priority: organization_id > domain > normalized name
  const id = company.organization_id;
  const domain = company.organization_domain || company.company_domain;
  const name = company.organization_name || company.company_name;

  if (id && id !== "null" && id !== "undefined" && String(id).trim()) {
    return `id:${id}`;
  }
  if (domain && domain !== "null" && domain !== "undefined") {
    const clean = String(domain).toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/+$/, "");
    if (clean) return `domain:${clean}`;
  }
  if (name && name !== "null" && name !== "undefined") {
    const normalized = String(name)
      .replace(/\b(inc|llc|ltd|limited|corp|corporation|co|company|gmbh|sarl|sa|spa|pty|plc|ag|nv|bv)\b\.?/gi, "")
      .replace(/[^a-z0-9\s]/gi, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
    if (normalized) return `name:${normalized}`;
  }
  return null;
}

async function populate() {
  const startTime = Date.now();
  const BATCH_SIZE = 2000;
  let processedCount = 0;
  let companyCount = 0;
  let searchAfter = null;
  let resumeFile = "/tmp/companies_index_progress.json";
  const fs = require("fs");

  // Check for resume
  const args = process.argv.slice(2);
  const doResume = args.includes("--resume");
  if (doResume && fs.existsSync(resumeFile)) {
    try {
      const saved = JSON.parse(fs.readFileSync(resumeFile, "utf8"));
      searchAfter = saved.searchAfter;
      companyCount = saved.companyCount || 0;
      processedCount = saved.processedCount || 0;
      console.log(`[RESUME] Resuming from ${processedCount.toLocaleString()} contacts processed, ${companyCount.toLocaleString()} companies found`);
    } catch (e) {
      console.log(`[RESUME] Could not read progress file, starting fresh`);
    }
  }

  // Check if source exists
  const srcExists = await esClient.indices.exists({ index: ES_SOURCE });
  if (!srcExists) {
    console.log(`[ERROR] Source index "${ES_SOURCE}" does not exist.`);
    console.log(`  Run createOptimizedSearchIndex.js first with --reindex --swap`);
    return false;
  }

  const srcCount = await esClient.count({ index: ES_SOURCE });
  console.log(`[POPULATE] Source "${ES_SOURCE}": ${srcCount.count.toLocaleString()} contacts`);
  console.log(`[POPULATE] Target "${ES_TARGET}": deduplicated companies`);
  console.log(`[POPULATE] This will take a while — each contact scanned, deduplicated, and the first of each company stored.\n`);

  // Scroll through all contacts, deduplicate, bulk-insert companies
  const uniqueCompanies = new Map(); // dedupKey → companyDoc

  let hasMore = true;
  let scrollId = null;
  let batchNum = 0;

  try {
    // Initial search with scroll
    const query = {
      index: ES_SOURCE,
      size: BATCH_SIZE,
      _source: [
        "organization_id", "organization_domain", "organization_name",
        "company_name", "company_domain", "organization_website_url",
        "sanitized_organization_name_unanalyzed",
        "company_city", "company_state", "company_country", "company_postal_code",
        "industry", "employee_range", "employee_count", "keywords",
        "company_address", "company_phone", "mobile_phone",
        "facebook_url", "twitter_url", "linkedin_url", "company_linkedin_url"
      ],
      sort: ["_doc"],
      query: {
        bool: {
          must: [
            {
              bool: {
                should: [
                  { exists: { field: "organization_id" } },
                  { exists: { field: "organization_domain" } },
                  { exists: { field: "organization_name" } },
                  { exists: { field: "company_name" } },
                  { exists: { field: "company_domain" } }
                ],
                minimum_should_match: 1
              }
            }
          ]
        }
      }
    };

    if (searchAfter) {
      query.search_after = searchAfter;
    }

    let response = await esClient.search({
      ...query,
      scroll: "30m"
    });
    scrollId = response._scroll_id;
    let hits = response.hits.hits;

    while (hits.length > 0) {
      batchNum++;

      for (const hit of hits) {
        processedCount++;
        const src = hit._source;

        const company = {
          organization_id: src.organization_id,
          organization_domain: src.organization_domain,
          organization_name: src.organization_name,
          company_name: src.company_name,
          company_domain: src.company_domain,
          organization_website_url: src.organization_website_url,
          sanitized_organization_name_unanalyzed: src.sanitized_organization_name_unanalyzed,
          company_city: src.company_city,
          company_state: src.company_state,
          company_country: src.company_country,
          company_postal_code: src.company_postal_code,
          industry: src.industry,
          employee_range: src.employee_range,
          employee_count: src.employee_count,
          keywords: src.keywords,
          company_address: src.company_address,
          company_phone: src.company_phone,
          mobile_phone: src.mobile_phone,
          facebook_url: src.facebook_url,
          twitter_url: src.twitter_url,
          linkedin_url: src.linkedin_url,
          company_linkedin_url: src.company_linkedin_url
        };

        const dedupKey = generateDedupKey(company);
        if (!dedupKey) continue;

        if (uniqueCompanies.has(dedupKey)) {
          // Merge: keep existing entry, just increment contact count
          uniqueCompanies.get(dedupKey)._contactCount =
            (uniqueCompanies.get(dedupKey)._contactCount || 1) + 1;
        } else {
          company._contactCount = 1;
          uniqueCompanies.set(dedupKey, company);
          companyCount++;
        }
      }

      if (batchNum % 50 === 0) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        const rate = (processedCount / Math.max(elapsed, 1)).toFixed(0);
        const pct = srcCount.count > 0 ? ((processedCount / srcCount.count) * 100).toFixed(2) : "?";
        console.log(`  ${processedCount.toLocaleString()}/${srcCount.count.toLocaleString()} (${pct}%) contacts | ${companyCount.toLocaleString()} unique companies | ${rate} docs/s`);

        // Save progress for resume
        searchAfter = hits[hits.length - 1].sort;
        fs.writeFileSync(resumeFile, JSON.stringify({
          searchAfter,
          companyCount,
          processedCount,
          updatedAt: new Date().toISOString()
        }));
      }

      // Next scroll batch
      try {
        response = await esClient.scroll({
          scroll_id: scrollId,
          scroll: "30m"
        });
        scrollId = response._scroll_id;
        hits = response.hits.hits;
      } catch (scrollErr) {
        console.log(`[SCROLL] Error, re-initializing: ${scrollErr.message}`);
        response = await esClient.search({
          ...query,
          search_after: hits.length > 0 ? hits[hits.length - 1].sort : undefined,
          scroll: "30m"
        });
        scrollId = response._scroll_id;
        hits = response.hits.hits;
      }
    }

    // ── Bulk insert all unique companies ─────────────────────────────────
    console.log(`\n[DONE] Scanned ${processedCount.toLocaleString()} contacts, found ${companyCount.toLocaleString()} unique companies`);
    console.log(`[BULK] Indexing ${companyCount.toLocaleString()} companies into "${ES_TARGET}" ...`);

    let batch = [];
    let indexed = 0;
    const dedupValues = Array.from(uniqueCompanies.values());

    for (const company of dedupValues) {
      // Build a location string for the location filter
      const parts = [company.company_city, company.company_state, company.company_country, company.company_postal_code]
        .filter(Boolean);
      company.location = parts.join(", ");

      batch.push({ index: { _index: ES_TARGET } });
      batch.push(company);

      if (batch.length >= 4000) {
        const res = await esClient.bulk({ body: batch, refresh: false });
        if (res.errors) {
          const errors = res.items.filter(i => i.index?.error);
          for (const e of errors.slice(0, 3)) {
            console.log(`  [ERROR] ${e.index?.error?.reason}`);
          }
        }
        indexed += batch.length / 2;
        const pct = ((indexed / companyCount) * 100).toFixed(1);
        process.stdout.write(`\r  ${indexed.toLocaleString()}/${companyCount.toLocaleString()} (${pct}%) companies indexed`);
        batch = [];
      }
    }

    // Flush final batch
    if (batch.length > 0) {
      const res = await esClient.bulk({ body: batch, refresh: false });
      if (res.errors) {
        const errors = res.items.filter(i => i.index?.error);
        for (const e of errors.slice(0, 3)) {
          console.log(`  [ERROR] ${e.index?.error?.reason}`);
        }
      }
      indexed += batch.length / 2;
    }

    // Refresh
    await esClient.indices.refresh({ index: ES_TARGET });
    const finalCount = await esClient.count({ index: ES_TARGET });

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\n[DONE] ${finalCount.count.toLocaleString()} companies indexed in ${elapsed}s`);
    console.log(`  Dedup rate: ${(processedCount / Math.max(finalCount.count, 1)).toFixed(1)} contacts per company`);

    // Clean up scroll
    try { await esClient.clearScroll({ scroll_id: scrollId }); } catch (_) {}
    try { fs.unlinkSync(resumeFile); } catch (_) {}

    return true;

  } catch (err) {
    console.error(`\n[FATAL] ${err.message}`);
    if (err.meta?.body?.error) {
      console.error(JSON.stringify(err.meta.body.error).substring(0, 500));
    }
    try { await esClient.clearScroll({ scroll_id: scrollId }); } catch (_) {}
    process.exit(1);
  }
}

async function main() {
  console.log("═══════════════════════════════════════════════════════");
  console.log("  Companies ES Index Creator");
  console.log("═══════════════════════════════════════════════════════\n");

  const info = await esClient.info();
  console.log(`[ES] Version: ${info.version.number}\n`);

  const args = process.argv.slice(2);
  const doPopulate = args.includes("--populate");

  if (args.includes("--reset")) {
    console.log("[RESET] Deleting existing index ...");
    try {
      await esClient.indices.delete({ index: ES_TARGET });
      console.log("[RESET] Deleted");
    } catch (e) {
      if (!e.message?.includes("index_not_found_exception")) {
        console.log(`[RESET] Warning: ${e.message}`);
      }
    }
  }

  const created = await createIndex();
  if (created && doPopulate) {
    await populate();
  } else if (!created && doPopulate) {
    console.log("[WARN] Index already exists. Use --reset --populate to recreate.");
  }

  console.log("\n─── Next Steps ──────────────────────────────────────────");
  console.log("  Run with --reset --populate to recreate & populate from scratch");
  console.log("  Run with --populate --resume to resume interrupted population\n");
}

main().catch(err => {
  console.error("\n[FATAL]", err.message);
  console.error(err.meta?.body?.error || err.stack);
  process.exit(1);
});
