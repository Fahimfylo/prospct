const { Client } = require("@elastic/elasticsearch");

const esClient = new Client({
  node: "https://75.119.131.143:9200",
  auth: {
    username: "elastic",
    password: "kxz97GRgvI6a55f5QjmZ",
  },
  tls: {
    rejectUnauthorized: false,
  },
  sniffOnStart: false,
  sniffOnConnectionFault: false,
});

async function diagnoseEmployeeField() {
  try {
    console.log("\n=== 📊 EMPLOYEE FIELD DIAGNOSTIC ===\n");

    // 1. Check Elasticsearch mapping for the field
    console.log("1️⃣  Checking ES mapping...");
    const mapping = await esClient.indices.getMapping({ index: "contacts_search" });
    const properties = mapping.contacts_search.mappings.properties;
    
    if (properties.organization_num_current_employees) {
      console.log("   ✅ Field EXISTS in mapping:");
      console.log("   ", JSON.stringify(properties.organization_num_current_employees, null, 2));
    } else {
      console.log("   ❌ Field NOT IN MAPPING - This is the problem!");
    }

    // 2. Check how many documents have this field populated
    console.log("\n2️⃣  Checking data population...");
    const statsQuery = {
      aggs: {
        stats: {
          stats: {
            field: "organization_num_current_employees"
          }
        },
        null_count: {
          filter: {
            term: {
              "organization_num_current_employees": null
            }
          }
        },
        exists_count: {
          filter: {
            exists: {
              field: "organization_num_current_employees"
            }
          }
        }
      },
      size: 0
    };

    const stats = await esClient.search({
      index: "contacts_search",
      body: statsQuery
    });

    const existsCount = stats.aggregations.exists_count.doc_count;
    const totalCount = stats.hits.total.value;
    
    console.log(`   Documents with field: ${existsCount} / ${totalCount}`);
    console.log(`   Coverage: ${((existsCount / totalCount) * 100).toFixed(2)}%`);

    if (stats.aggregations.stats.count > 0) {
      console.log(`   Stats: min=${stats.aggregations.stats.min}, max=${stats.aggregations.stats.max}, avg=${stats.aggregations.stats.avg.toFixed(0)}`);
    } else {
      console.log("   ❌ No numeric data found in field!");
    }

    // 3. Test range query
    console.log("\n3️⃣  Testing range query (201-500)...");
    const testQuery = await esClient.search({
      index: "contacts_search",
      body: {
        query: {
          range: {
            organization_num_current_employees: {
              gte: 201,
              lte: 500
            }
          }
        },
        size: 5
      }
    });

    const hitCount = testQuery.hits.total.value;
    console.log(`   Results: ${hitCount} documents match "201-500" range`);
    
    if (hitCount > 0) {
      console.log("   ✅ Range query works! Sample value:", testQuery.hits.hits[0]._source.organization_num_current_employees);
    } else {
      console.log("   ⚠️  No results - either no data in range or mapping issue");
    }

    // 4. Show sample documents
    console.log("\n4️⃣  Sample documents with this field...");
    const samples = await esClient.search({
      index: "contacts_search",
      body: {
        query: {
          exists: {
            field: "organization_num_current_employees"
          }
        },
        size: 3,
        _source: ["organization_name", "organization_num_current_employees"]
      }
    });

    samples.hits.hits.forEach((hit, idx) => {
      console.log(`   Doc ${idx + 1}: ${hit._source.organization_name || "Not Available"} → ${hit._source.organization_num_current_employees}`);
    });

  } catch (error) {
    console.error("❌ Error during diagnostic:", error.message);
  }
}

diagnoseEmployeeField();
