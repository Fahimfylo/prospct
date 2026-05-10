#!/usr/bin/env node
/**
 * Diagnostic script to check ES mapping and field data
 * Run: node scripts/diagnoseCompanyFields.js
 */

require("dotenv").config();
const esClient = require("../config/elasticsearch");

async function diagnose() {
  console.log("🔍 Diagnosing Company Fields in Elasticsearch\n");
  console.log("=".repeat(60));

  try {
    // 1. Check index mapping for company fields
    console.log("\n📋 STEP 1: Checking field mappings...\n");
    const mapping = await esClient.indices.getMapping({ index: "contacts_search" });
    const props = mapping["contacts_search"].mappings.properties;

    const companyFields = [
      "organization_name",
      "company_name",
      "organization_domain",
      "organization_id",
    ];

    companyFields.forEach((field) => {
      const fieldMapping = props[field];
      if (fieldMapping) {
        console.log(`✅ ${field}: type="${fieldMapping.type}"`);
        if (fieldMapping.fields?.keyword) {
          console.log(`   └─ .keyword subfield: YES`);
        } else {
          console.log(`   └─ .keyword subfield: NO ⚠️`);
        }
      } else {
        console.log(`❌ ${field}: NOT FOUND in mapping`);
      }
    });

    // 2. Sample actual documents to see field values
    console.log("\n📄 STEP 2: Sampling actual documents...\n");
    const sample = await esClient.search({
      index: "contacts_search",
      size: 5,
      query: { exists: { field: "organization_name" } },
      _source: ["organization_name", "company_name", "organization_domain", "organization_id"],
    });

    console.log("Sample records:");
    sample.hits.hits.forEach((hit, i) => {
      const src = hit._source;
      console.log(`\n  Record ${i + 1}:`);
      console.log(`    organization_name: ${JSON.stringify(src.organization_name)}`);
      console.log(`    company_name: ${JSON.stringify(src.company_name)}`);
      console.log(`    organization_domain: ${JSON.stringify(src.organization_domain)}`);
      console.log(`    organization_id: ${JSON.stringify(src.organization_id)}`);
    });

    // 3. Check which fields actually have data
    console.log("\n📊 STEP 3: Field existence counts...\n");

    const fieldsToCheck = [
      "organization_name",
      "company_name",
      "organization_domain",
      "organization_id",
    ];

    for (const field of fieldsToCheck) {
      try {
        const count = await esClient.count({
          index: "contacts_search",
          query: { exists: { field } },
        });
        console.log(`  ${field}: ${count.count.toLocaleString()} docs`);
      } catch (err) {
        console.log(`  ${field}: ERROR - ${err.message}`);
      }
    }

    // 4. Check for keyword subfield counts
    console.log("\n🔤 STEP 4: Checking .keyword subfield usage...\n");

    const keywordFields = [
      "organization_name.keyword",
      "company_name.keyword",
      "organization_domain.keyword",
      "organization_id.keyword",
    ];

    for (const field of keywordFields) {
      try {
        const count = await esClient.count({
          index: "contacts_search",
          query: { exists: { field } },
        });
        console.log(`  ${field}: ${count.count.toLocaleString()} docs`);
      } catch (err) {
        console.log(`  ${field}: NOT AVAILABLE (no .keyword subfield)`);
      }
    }

    // 5. Test cardinality on actual fields
    console.log("\n🎯 STEP 5: Testing cardinality aggregations...\n");

    const testFields = [
      { name: "organization_name.keyword", display: "org_name.keyword" },
      { name: "company_name.keyword", display: "company_name.keyword" },
      { name: "organization_domain.keyword", display: "org_domain.keyword" },
      { name: "organization_id.keyword", display: "org_id.keyword" },
    ];

    for (const field of testFields) {
      try {
        const result = await esClient.search({
          index: "contacts_search",
          size: 0,
          body: {
            aggs: {
              unique: {
                cardinality: {
                  field: field.name,
                  precision_threshold: 1000,
                },
              },
            },
          },
        });
        const unique = result.aggregations?.unique?.value || 0;
        console.log(`  ${field.display}: ${unique.toLocaleString()} unique values`);
      } catch (err) {
        console.log(`  ${field.display}: FAILED - ${err.message.split("\n")[0]}`);
      }
    }

    // 6. Check for "[missing]" values
    console.log("\n⚠️ STEP 6: Checking for '[missing]' values...\n");

    try {
      const missingCount = await esClient.count({
        index: "contacts_search",
        query: {
          term: { "organization_name.keyword": "[missing]" },
        },
      });
      console.log(`  Records with "[missing]" org_name: ${missingCount.count.toLocaleString()}`);
    } catch (err) {
      console.log(`  Could not check [missing] values: ${err.message.split("\n")[0]}`);
    }

    console.log("\n" + "=".repeat(60));
    console.log("✅ Diagnosis complete!");
    console.log("\nNext steps:");
    console.log("1. If .keyword fields are missing, you need to reindex with proper mapping");
    console.log("2. If domain/id fields are empty, data needs to be enriched");
    console.log("3. Use the fields that actually have data and .keyword subfields");

  } catch (error) {
    console.error("\n❌ Diagnostic failed:", error.message);
    console.error(error.stack);
  }
}

diagnose();
