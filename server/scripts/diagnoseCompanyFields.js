#!/usr/bin/env node
/**
 * Diagnostic script to check ES mapping and field data
 * Run: node scripts/diagnoseCompanyFields.js
 */

require("dotenv").config();
const esClient = require("../config/elasticsearch");

async function diagnose() {

  try {
    // 1. Check index mapping for company fields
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
        if (fieldMapping.fields?.keyword) {
        } else {
        }
      } else {
      }
    });

    // 2. Sample actual documents to see field values
    const sample = await esClient.search({
      index: "contacts_search",
      size: 5,
      query: { exists: { field: "organization_name" } },
      _source: ["organization_name", "company_name", "organization_domain", "organization_id"],
    });

    sample.hits.hits.forEach((hit, i) => {
      const src = hit._source;
    });

    // 3. Check which fields actually have data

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
      } catch (err) {
      }
    }

    // 4. Check for keyword subfield counts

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
      } catch (err) {
      }
    }

    // 5. Test cardinality on actual fields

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
      } catch (err) {
      }
    }

    // 6. Check for "[missing]" values

    try {
      const missingCount = await esClient.count({
        index: "contacts_search",
        query: {
          term: { "organization_name.keyword": "[missing]" },
        },
      });
    } catch (err) {
    }


  } catch (error) {
    console.error("\n❌ Diagnostic failed:", error.message);
    console.error(error.stack);
  }
}

diagnose();
