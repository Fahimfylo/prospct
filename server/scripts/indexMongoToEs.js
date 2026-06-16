#!/usr/bin/env node
// ──────────────────────────────────────────────────────────────────────────────
// MongoDB → Elasticsearch Migration (V2 — Optimized Index, Parallel Workers)
//
// Writes directly into the optimized contacts_search index (5 shards, wildcard
// types). Can run multiple parallel workers for faster throughput.
//
// Usage:
//   Single worker:  node indexMongoToEs.js [--resume]
//   Multi-worker:   node indexMongoToEs.js --workers 3
//
// Progress saves to tmp/progress_contacts_v5.json (single worker) or
// tmp/progress_worker_N.json (multi-worker). Survives reboot/Ctrl+C.
// ──────────────────────────────────────────────────────────────────────────────
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const esClient = require("../config/elasticsearch");
const fs = require("fs");
const path = require("path");
const os = require("os");

const BATCH_SIZE = 10000;
const PROGRESS_DIR = path.join(__dirname, "../../tmp");
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const ES_INDEX = "contacts_search";
const COLLECTION = "contacts_v5";

const logger = {
  info:  (m) => console.log(`[${new Date().toLocaleTimeString()}] INFO:  ${m}`),
  warn:  (m) => console.log(`[${new Date().toLocaleTimeString()}] WARN:  ${m}`),
  error: (m) => console.log(`[${new Date().toLocaleTimeString()}] ERROR: ${m}`),
};

// ── Partition ranges for parallel workers ────────────────────────────────────
async function getPartitions(workerCount) {
  const conn = await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 30000 });
  const coll = conn.connection.db.collection(COLLECTION);
  const total = await coll.estimatedDocumentCount();

  if (workerCount <= 1) {
    await mongoose.disconnect();
    return [{ gte: null, lte: null, total }];
  }

  logger.info(`Computing ${workerCount} partition boundaries via $bucketAuto ...`);
  const buckets = await coll.aggregate([
    { $sort: { _id: 1 } },
    {
      $bucketAuto: {
        groupBy: "$_id",
        buckets: workerCount,
        output: { count: { $sum: 1 }, min: { $min: "$_id" }, max: { $max: "$_id" } },
      },
    },
  ]).toArray();

  await mongoose.disconnect();

  const partitions = [];
  for (let i = 0; i < buckets.length; i++) {
    partitions.push({
      gte: i === 0 ? null : buckets[i].min,
      lte: i === buckets.length - 1 ? null : buckets[i].max,
      total: buckets[i].count,
    });
  }
  logger.info(`Partitions: ${partitions.map(p => `~${p.total.toLocaleString()}`).join(" + ")}`);
  return partitions;
}

// ── Progress helpers ─────────────────────────────────────────────────────────
function saveProgress(state, workerId) {
  try {
    const file = workerId >= 0
      ? path.join(PROGRESS_DIR, `progress_worker_${workerId}.json`)
      : path.join(PROGRESS_DIR, "progress_contacts_v5.json");
    if (!fs.existsSync(PROGRESS_DIR)) fs.mkdirSync(PROGRESS_DIR, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state, null, 2));
  } catch (_) {}
}

function loadProgress(workerId) {
  const file = workerId >= 0
    ? path.join(PROGRESS_DIR, `progress_worker_${workerId}.json`)
    : path.join(PROGRESS_DIR, "progress_contacts_v5.json");
  try { if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8")); } catch (_) {}
  return null;
}

function clearProgress(workerId) {
  const file = workerId >= 0
    ? path.join(PROGRESS_DIR, `progress_worker_${workerId}.json`)
    : path.join(PROGRESS_DIR, "progress_contacts_v5.json");
  try { if (fs.existsSync(file)) fs.unlinkSync(file); } catch (_) {}
}

function saveMasterProgress(state) {
  try {
    if (!fs.existsSync(PROGRESS_DIR)) fs.mkdirSync(PROGRESS_DIR, { recursive: true });
    fs.writeFileSync(path.join(PROGRESS_DIR, "progress_master.json"), JSON.stringify(state, null, 2));
  } catch (_) {}
}

function loadMasterProgress() {
  try {
    const f = path.join(PROGRESS_DIR, "progress_master.json");
    if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch (_) {}
  return null;
}

// ── ES document builder ───────────────────────────────────────────────────────
function buildEsDocument(contactDoc) {
  const source = contactDoc._source || {};
  const esDoc = { ...source };
  const firstName = source.firstName || source.first_name || "";
  const lastName = source.lastName || source.last_name || "";
  esDoc.full_name = [firstName, lastName].filter(Boolean).join(" ");
  if (!esDoc.full_name && source.full_name) esDoc.full_name = source.full_name;
  return esDoc;
}

// ── Bulk with retry ───────────────────────────────────────────────────────────
async function bulkWithRetry(body, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await esClient.bulk({ body, refresh: false, timeout: "120s" });
    } catch (err) {
      const retryable =
        err.message?.includes("timeout") || err.message?.includes("429") ||
        err.message?.includes("503") || err.message?.includes("es_rejected") ||
        err.message?.includes("socket") || err.message?.includes("ECONNRESET");
      if (retryable && attempt < maxRetries) {
        const wait = Math.min(1000 * Math.pow(2, attempt), 30000);
        logger.warn(`Retry ${attempt}: ${err.message}. Waiting ${wait}ms ...`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw err;
    }
  }
}

// ── Single worker migration ──────────────────────────────────────────────────
async function migrateWorker(partition, workerId) {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 30000, connectTimeoutMS: 30000 });
  const coll = mongoose.connection.db.collection(COLLECTION);
  const total = partition.total || (await coll.estimatedDocumentCount());
  const label = workerId >= 0 ? `[Worker ${workerId}]` : "";
  const startWall = Date.now();

  // Resume?
  const saved = loadProgress(workerId);
  let lastId = saved?.lastId || null;
  let indexed = saved?.indexed || 0;
  let errors = saved?.errors || 0;

  if (saved) logger.info(`${label} Resuming from ${indexed.toLocaleString()} docs (lastId: "${lastId}")`);

  // Build cursor with range
  const filter = {};
  const workerLabel = workerId >= 0 ? ` (range ${partition.gte} – ${partition.lte || "end"})` : "";
  logger.info(`${label} Starting migration${workerLabel} ...`);

  if (partition.gte && partition.lte) {
    filter._id = { $gte: partition.gte, $lte: partition.lte };
  } else if (partition.gte) {
    filter._id = { $gte: partition.gte };
  } else if (partition.lte) {
    filter._id = { $lte: partition.lte };
  }

  if (lastId) {
    filter._id = { ...filter._id, $gte: lastId };
  }

  const cursor = coll.find(filter)
    .sort({ _id: 1 })
    .batchSize(BATCH_SIZE)
    .maxTimeMS(3600000);

  let batch = [];
  let batchCount = 0;
  let lastLog = Date.now();

  // Graceful shutdown
  const shutdown = async () => {
    logger.info(`\n${label} Shutdown — flushing ${(batch.length/2).toLocaleString()} docs ...`);
    if (batch.length > 0) {
      try {
        const res = await bulkWithRetry(batch);
        if (res.errors) errors += res.items.filter(i => i.index?.error).length;
        indexed += batch.length / 2;
      } catch (_) {}
    }
    saveProgress({ lastId, indexed, errors, updatedAt: new Date().toISOString() }, workerId);
    logger.info(`${label} Saved at ${indexed.toLocaleString()} docs. Resume with --resume${workerId >= 0 ? ` --worker ${workerId}` : ""}`);
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  for await (const doc of cursor) {
    lastId = doc._id;
    const esDoc = buildEsDocument(doc);
    batch.push({ index: { _index: ES_INDEX, _id: String(doc._id) } });
    batch.push(esDoc);

    if (batch.length >= BATCH_SIZE * 2) {
      batchCount++;
      try {
        const res = await bulkWithRetry(batch);
        if (res.errors) errors += res.items.filter(i => i.index?.error).length;
      } catch (err) {
        logger.error(`${label} Bulk failed: ${err.message}`);
        saveProgress({ lastId, indexed, errors }, workerId);
        await mongoose.disconnect();
        process.exit(1);
      }
      indexed += batch.length / 2;
      batch = [];

      const now = Date.now();
      if (now - lastLog >= 10000) {
        logWorkerProgress(label, indexed, total, errors, startWall);
        lastLog = now;
      }
      // Save progress every 100 batches
      if (batchCount % 100 === 0) saveProgress({ lastId, indexed, errors }, workerId);
    }
  }

  // Flush final batch
  if (batch.length > 0) {
    try {
      const res = await bulkWithRetry(batch);
      if (res.errors) errors += res.items.filter(i => i.index?.error).length;
      indexed += batch.length / 2;
    } catch (err) {
      logger.error(`${label} Final flush failed: ${err.message}`);
      saveProgress({ lastId, indexed, errors }, workerId);
      await mongoose.disconnect();
      process.exit(1);
    }
  }

  const elapsed = ((Date.now() - startWall) / 1000).toFixed(1);
  const rate = (indexed / Math.max(elapsed, 1)).toFixed(0);
  logger.info(`${label} DONE — ${indexed.toLocaleString()} docs in ${elapsed}s (${rate} docs/s)`);

  clearProgress(workerId);
  await mongoose.disconnect();
  return { indexed, errors };
}

function logWorkerProgress(label, indexed, total, errors, startTime) {
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const rate = (indexed / Math.max(elapsed, 1)).toFixed(0);
  const pct = total > 0 ? ((indexed / total) * 100).toFixed(2) : "?";
  const left = rate > 0 && total > 0 ? ((total - indexed) / rate / 60).toFixed(1) : "?";
  const bar = "█".repeat(Math.round((indexed / Math.max(total, 1)) * 10)) + "░".repeat(10 - Math.round((indexed / Math.max(total, 1)) * 10));
  logger.info(`${label} ${bar} ${indexed.toLocaleString().padStart(total.toLocaleString().length, " ")}/${total.toLocaleString()} (${pct}%) ${rate} docs/s ETA ${left}min err:${errors}`);
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);

  // Check args
  const workerArg = args.find(a => a.startsWith("--worker="));
  const workerId = workerArg ? parseInt(workerArg.split("=")[1], 10) : -1;
  const totalWorkersArg = args.find(a => a.startsWith("--workers="));
  const totalWorkers = totalWorkersArg ? parseInt(totalWorkersArg.split("=")[1], 10) : 1;
  const doResume = args.includes("--resume");

  const esInfo = await esClient.info();
  console.log(`\n[ES] ${esInfo.version.number}  |  Index: ${ES_INDEX}  |  Workers: ${totalWorkers}\n`);

  // ── Multi-worker mode ────────────────────────────────────────────────────
  if (totalWorkers > 1 && workerId < 0) {
    // Master process — fork workers
    const partitions = await getPartitions(totalWorkers);

    const results = [];
    for (let i = 0; i < totalWorkers; i++) {
      const child = require("child_process").fork(__filename, [
        `--worker=${i}`,
        `--workers=${totalWorkers}`,
        ...(doResume ? ["--resume"] : []),
      ], { stdio: "inherit" });
      results.push(new Promise((resolve) => child.on("exit", resolve)));
    }
    await Promise.all(results);
    logger.info("All workers complete");

    // Verify total
    const count = await esClient.count({ index: ES_INDEX });
    const mongo = mongoose.createConnection(MONGO_URI);
    const total = await mongo.db.collection(COLLECTION).estimatedDocumentCount();
    logger.info(`ES: ${count.count.toLocaleString()} / Mongo: ${total.toLocaleString()}`);
    await mongo.close();
    clearProgress(-2); // clear master progress
    return;
  }

  // ── Worker or single-process mode ────────────────────────────────────────
  if (workerId >= 0) {
    // Worker in multi-process mode
    const masterProgress = loadMasterProgress();
    const partitions = masterProgress?.partitions;
    if (!partitions) {
      logger.error("No master progress found. Run without --worker first.");
      process.exit(1);
    }
    const partition = partitions[workerId];
    await migrateWorker(partition, workerId);
  } else {
    // Single process mode
    const total = (await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 30000 }).then(c => c.connection.db.collection(COLLECTION).estimatedDocumentCount()));
    await mongoose.disconnect();
    await migrateWorker({ total, gte: null, lte: null }, -1);
  }
}

main().catch(err => {
  logger.error(`FATAL: ${err.message}`);
  if (err.meta?.body?.error) logger.error(JSON.stringify(err.meta.body.error).substring(0, 500));
  process.exit(1);
});
