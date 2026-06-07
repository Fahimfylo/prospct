#!/usr/bin/env node
require("dotenv").config();
const mongoose = require("mongoose");
const esClient = require("../config/elasticsearch");
const os = require("os");
const logger = require("../utils/logger");

const BATCH_SIZE = 10000;
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const ES_INDEX = "contacts_search";

function formatBytes(bytes) {
  const sizes = ["B", "KB", "MB", "GB"];
  if (!bytes || bytes === 0) return "0 B";
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), sizes.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

function showHeader() {
  const line = "═".repeat(58);
  logger.info(`\n${line}`);
  logger.info(`  MongoDB → Elasticsearch Migration`);
  logger.info(`  ES Index : ${ES_INDEX}`);
  logger.info(`  ES Node  : ${esClient?.connectionPool?.urls?.[0]?.toString() || "configured"}`);
  logger.info(`  Batch    : ${BATCH_SIZE.toLocaleString()} docs`);
  logger.info(`  Node     : ${process.version} | ${os.platform()} | ${os.arch()}`);
  logger.info(`  Memory   : ${formatBytes(os.totalmem())} total`);
  logger.info(`${line}\n`);
}

async function connectMongo() {
  await mongoose.connect(MONGO_URI);
  logger.info(`[Mongo] Connected to "${mongoose.connection.db?.databaseName || "?"}"`);
}

async function ensureIndex() {
  const exists = await esClient.indices.exists({ index: ES_INDEX });
  if (exists) {
    logger.info(`[ES] Index "${ES_INDEX}" already exists`);
    return;
  }
  logger.info(`[ES] Creating index "${ES_INDEX}" with mapping...`);
  await esClient.indices.create({
    index: ES_INDEX,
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
  logger.info(`[ES] Index "${ES_INDEX}" created`);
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

function logProgress(indexed, total, errors, startTime) {
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const rate = (indexed / Math.max(elapsed, 1)).toFixed(0);
  const pct = total > 0 ? ((indexed / total) * 100).toFixed(2) : "?";
  const remaining = rate > 0 ? ((total - indexed) / rate).toFixed(0) : "?";
  const eta = remaining !== "?" ? `${(remaining / 60).toFixed(1)}min` : "?";
  const mem = formatBytes(process.memoryUsage().heapUsed);
  const barLen = 20;
  const filled = total > 0 ? Math.round((indexed / total) * barLen) : 0;
  const bar = "█".repeat(filled) + "░".repeat(barLen - filled);
  logger.info(
    `[${new Date().toLocaleTimeString()}] ${bar}  ` +
    `${indexed.toLocaleString().padStart(total.toLocaleString().length, " ")}/${total.toLocaleString()} ` +
    `(${pct}%)  ${rate} docs/s  ETA: ${eta.padStart(7, " ")}  ` +
    `err:${errors}  mem:${mem}`
  );
}

function logErrors(res, batchSize) {
  const errorItems = res.items.filter(i => i.index?.error);
  if (errorItems.length === 0) return 0;
  const samples = errorItems.slice(0, 3);
  for (const item of samples) {
    const err = item.index?.error;
    logger.warn(`  [ES Error] id=${item.index?._id || "?"} type=${err?.type} reason=${err?.reason?.substring?.(0, 120) || "?"}`);
  }
  if (errorItems.length > 3) {
    logger.warn(`  ... and ${errorItems.length - 3} more errors in this batch`);
  }
  return errorItems.length;
}

async function run() {
  showHeader();

  try {
    /* ── MongoDB ── */
    await connectMongo();
    const db = mongoose.connection.db;
    const dbName = db.databaseName;
    const collName = "contacts_v5";
    const coll = db.collection(collName);
    const total = await coll.estimatedDocumentCount();
    logger.info(`[Mongo] Collection "${dbName}.${collName}" → ${total.toLocaleString()} documents\n`);

    /* ── ES starting state ── */
    // Force reset index if requested
    if (process.env.RESET_ES_INDEX === "true" || process.argv.includes('--reset')) {
      try {
        await esClient.indices.delete({ index: ES_INDEX });
        logger.info(`[ES] Deleted index "${ES_INDEX}" before migration`);
      } catch (e) {
        logger.warn(`[ES] Could not delete index "${ES_INDEX}": ${e.message}`);
      }
    }
    await ensureIndex();
    let esStartCount = 0;
    try {
      const esStartRes = await esClient.count({ index: ES_INDEX });
      esStartCount = esStartRes.count || 0;
      logger.info(`[ES] "${ES_INDEX}" had ${esStartCount.toLocaleString()} docs before indexing\n`);
    } catch (_) {
      logger.info(`[ES] "${ES_INDEX}" count unavailable before indexing\n`);
    }

    /* ── Resume: skip already-indexed docs ── */
    let cursor;
    if (esStartCount > 0) {
      logger.info(`[Resume] Skipping ${esStartCount.toLocaleString()} already-indexed documents...`);
      const boundaryDoc = await coll.find({}, { _id: 1 })
        .sort({ _id: 1 })
        .skip(esStartCount)
        .limit(1)
        .maxTimeMS(120000)
        .next();
      if (!boundaryDoc) {
        logger.info("[Done] No remaining documents to index");
        const esCountRes = await esClient.count({ index: ES_INDEX });
        logger.info(`[ES] ${ES_INDEX} now has ${esCountRes.count.toLocaleString()} documents`);
        await mongoose.disconnect();
        process.exit(0);
      }
      logger.info(`[Resume] Starting from _id: ${boundaryDoc._id}`);
      cursor = coll.find({ _id: { $gte: boundaryDoc._id } })
        .sort({ _id: 1 })
        .batchSize(BATCH_SIZE);
    } else {
      cursor = coll.find({}).batchSize(BATCH_SIZE);
    }

    /* ── Stream from Mongo, bulk to ES ── */
    let batch = [];
    let indexed = 0;
    let errors = 0;
    const startTime = Date.now();

    for await (const doc of cursor) {
      const esDoc = buildEsDocument(doc);
      batch.push({ index: { _index: ES_INDEX, _id: doc._id } });
      batch.push(esDoc);

      if (batch.length >= BATCH_SIZE * 2) {
        const res = await esClient.bulk({ body: batch, refresh: false });
        if (res.errors) {
          errors += logErrors(res, batch.length / 2);
        }
        indexed += batch.length / 2;
        logProgress(indexed, total, errors, startTime);
        batch = [];
      }
    }

    /* ── Flush final batch ── */
    if (batch.length > 0) {
      const res = await esClient.bulk({ body: batch, refresh: false });
      if (res.errors) {
        errors += logErrors(res, batch.length / 2);
      }
      indexed += batch.length / 2;
      logProgress(indexed, total, errors, startTime);
    }

    /* ── Summary ── */
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const barLen = 20;
    const filled = total > 0 ? Math.round((indexed / total) * barLen) : barLen;
    const bar = "█".repeat(filled) + "░".repeat(barLen - filled);
    logger.info(`\n${"━".repeat(58)}`);
    logger.info(`  ${bar}  DONE`);
    logger.info(`  Indexed : ${indexed.toLocaleString()} documents`);
    logger.info(`  Time    : ${elapsed}s (${(indexed / Math.max(elapsed, 1)).toFixed(0)} docs/s avg)`);
    logger.info(`  Errors  : ${errors}`);
    logger.info(`  Memory  : ${formatBytes(process.memoryUsage().heapUsed)}`);

    /* ── Verify ── */
    const esCountRes = await esClient.count({ index: ES_INDEX });
    const esCount = esCountRes.count || 0;
    const ingested = esCount - esStartCount;
    logger.info(`  ES Docs : ${esCount.toLocaleString()} total (${ingested.toLocaleString()} new since start)`);
    const match = ingested === indexed ? "✓" : `✗ (expected ${indexed.toLocaleString()})`;
    logger.info(`  Match   : ${match}`);

    const endedAt = new Date().toLocaleString();
    logger.info(`  Ended   : ${endedAt}`);
    logger.info(`${"━".repeat(58)}\n`);

    await mongoose.disconnect();
    process.exit(errors > 0 ? 1 : 0);
  } catch (err) {
    logger.error(`\n${"━".repeat(58)}`);
    logger.error("  FATAL ERROR");
    logger.error(`  ${err.message || err}`);
    if (err?.meta?.body?.error) {
      logger.error(`  ES Error: ${JSON.stringify(err.meta.body.error).substring(0, 300)}`);
    }
    logger.error(`${"━".repeat(58)}\n`);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

run();
