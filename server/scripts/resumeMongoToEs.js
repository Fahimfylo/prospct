#!/usr/bin/env node
require("dotenv").config();
const mongoose = require("mongoose");
const esClient = require("../config/elasticsearch");

const BATCH_SIZE = 100000;
const PARALLEL = 3;
const ES_INDEX = "contacts_search";
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;

async function connectMongo() {
  await mongoose.connect(MONGO_URI, {
    serverSelectionTimeoutMS: 60000,
    socketTimeoutMS: 300000,
    connectTimeoutMS: 60000,
  });
  console.log("[Mongo] Connected");
}

async function ensureIndex() {
  const exists = await esClient.indices.exists({ index: ES_INDEX });
  if (exists) {
    console.log(`[ES] Index "${ES_INDEX}" already exists`);
    return;
  }
  console.log(`[ES] Creating index "${ES_INDEX}" with mapping...`);
  await esClient.indices.create({
    index: ES_INDEX,
    body: {
      settings: {
        number_of_shards: 5,
        number_of_replicas: 0,
        refresh_interval: -1,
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
          full_name: { type: "text", analyzer: "standard_lowercase" },
          email: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          title: { type: "text", analyzer: "standard_lowercase" },
          company_name: { type: "text", analyzer: "standard_lowercase", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          organization_name: { type: "text", analyzer: "standard_lowercase", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          company_domain: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          organization_domain: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          organization_id: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          company_city: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          company_state: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          company_country: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          company_postal_code: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          postal_code: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          industry: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          website: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          company_website: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          linkedin_url: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          company_linkedin_url: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          email_status: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          employee_count: { type: "integer" },
          employee_range: { type: "keyword" },
          revenue: { type: "double" },
          revenue_range: { type: "keyword" },
          technologies: { type: "keyword" },
          keywords: { type: "text", analyzer: "standard_lowercase" },
          person_gender: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          seniority: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          job_functions: { type: "nested", properties: { name: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } } } },
          founded_year: { type: "integer" },
          organization_founded_year: { type: "integer" },
          company_address: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          company_phone: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          mobile_phone: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          facebook_url: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } },
          twitter_url: { type: "text", fields: { keyword: { type: "keyword", ignore_above: 256 } } }
        },
        dynamic_templates: [
          {
            strings_as_keywords: {
              match_mapping_type: "string",
              mapping: {
                type: "text",
                fields: { keyword: { type: "keyword", ignore_above: 256 } }
              }
            }
          }
        ]
      }
    }
  });
  console.log(`[ES] Index "${ES_INDEX}" created`);
}

function buildEsDocument(contactDoc) {
  const source = contactDoc._source || {};
  const esDoc = { ...source };
  const firstName = source.firstName || source.first_name || "";
  const lastName = source.lastName || source.last_name || "";
  esDoc.full_name = [firstName, lastName].filter(Boolean).join(" ");
  if (!esDoc.full_name && source.full_name) {
    esDoc.full_name = source.full_name;
  }
  esDoc.importedAt = esDoc.importedAt || contactDoc.importedAt;
  return esDoc;
}

async function run() {
  try {
    await connectMongo();
    await ensureIndex();

    const db = mongoose.connection.db;
    const coll = db.collection("contacts_v5");
    const total = await coll.estimatedDocumentCount();

    const esCountRes = await esClient.count({ index: ES_INDEX });
    const esCount = esCountRes.count;
    console.log(`[ES] Already indexed: ${esCount.toLocaleString()} documents`);
    console.log(`[Mongo] Total documents: ${total.toLocaleString()}`);

    if (esCount >= total) {
      console.log("[Done] All documents already indexed");
      await mongoose.disconnect();
      process.exit(0);
    }

    const remaining = total - esCount;
    console.log(`[Info] Remaining to index: ${remaining.toLocaleString()}`);

    console.log("[ES] Optimizing for bulk indexing (replicas=0, refresh=-1)...");
    await esClient.indices.putSettings({
      index: ES_INDEX,
      body: { index: { number_of_replicas: 0, refresh_interval: "-1" } }
    }).catch(() => {});

    const startTime = Date.now();
    let indexed = esCount;
    let errors = 0;
    let inFlight = new Set();
    let logInterval = null;

    function logProgress(done, batchErrors) {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      const rate = (done / Math.max(elapsed, 1)).toFixed(0);
      const pct = remaining > 0 ? ((done / remaining) * 100).toFixed(2) : "?";
      const eta = rate > 0 ? ((remaining - done) / rate / 60).toFixed(1) : "?";
      console.log(`[${new Date().toLocaleTimeString()}] ${done.toLocaleString()}/${remaining.toLocaleString()} (${pct}%)  ${rate} docs/s  ETA: ${eta}min  errors: ${errors}`);
    }

    console.log("[Mongo] Skipping already-indexed documents...");

    // Phase 1: find the boundary _id efficiently using skip+limit(1)
    const boundaryDoc = await coll.find({}, { _id: 1 })
      .sort({ _id: 1 })
      .skip(esCount)
      .limit(1)
      .maxTimeMS(120000)
      .next();
    if (!boundaryDoc) {
      console.log("[Done] No remaining documents to index");
      await mongoose.disconnect();
      process.exit(0);
    }
    console.log(`[Mongo] Resume from _id: ${boundaryDoc._id}`);

    // Phase 2: use $gte cursor for efficient pagination
    const cursor = coll.find({ _id: { $gte: boundaryDoc._id } })
      .project({ _id: 1, _source: 1, importedAt: 1 })
      .sort({ _id: 1 })
      .batchSize(BATCH_SIZE);

    let batch = [];
    let docsThisBatch = 0;

    for await (const doc of cursor) {

      const esDoc = buildEsDocument(doc);
      batch.push({ index: { _index: ES_INDEX, _id: doc._id } });
      batch.push(esDoc);
      docsThisBatch++;

      if (docsThisBatch >= BATCH_SIZE) {
        const batchToSend = batch;
        batch = [];
        docsThisBatch = 0;

        const p = esClient.bulk({ body: batchToSend, refresh: false, timeout: "120s" })
          .then(res => {
            if (res.errors) {
              const errCount = res.items.filter(i => i.index?.error).length;
              errors += errCount;
            }
            indexed += batchToSend.length / 2;
            const done = indexed - esCount;
            logProgress(done, errors);
          })
          .catch(err => {
            errors += batchToSend.length / 2;
            console.error("[Bulk Error]", err.message);
          });

        inFlight.add(p);
        p.then(() => inFlight.delete(p));

        if (inFlight.size >= PARALLEL) {
          await Promise.race(inFlight);
        }
      }
    }

    if (batch.length > 0) {
      const res = await esClient.bulk({ body: batch, refresh: false, timeout: "120s" });
      if (res.errors) {
        errors += res.items.filter(i => i.index?.error).length;
      }
      indexed += batch.length / 2;
    }

    if (inFlight.size > 0) {
      await Promise.all(inFlight);
    }

    console.log("[ES] Restoring index settings...");
    await esClient.indices.putSettings({
      index: ES_INDEX,
      body: { index: { number_of_replicas: 1, refresh_interval: "30s" } }
    }).catch(() => {});

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const finalDone = indexed - esCount;
    console.log(`[Done] Indexed ${finalDone.toLocaleString()} documents in ${elapsed}s (${errors} errors)`);

    const finalCount = await esClient.count({ index: ES_INDEX });
    console.log(`[ES] ${ES_INDEX} now has ${finalCount.count.toLocaleString()} documents`);

    await mongoose.disconnect();
    process.exit(errors > 0 ? 1 : 0);
  } catch (err) {
    console.error("\n[Fatal]", err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

process.on("SIGINT", async () => {
  console.log("\n[Interrupt] Restoring ES settings and exiting...");
  try {
    await esClient.indices.putSettings({
      index: ES_INDEX,
      body: { index: { number_of_replicas: 1, refresh_interval: "30s" } }
    });
  } catch (e) {}
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});

run();
