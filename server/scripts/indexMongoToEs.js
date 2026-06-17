#!/usr/bin/env node
// ──────────────────────────────────────────────────────────────────────────────
// MongoDB → Elasticsearch Migration (V2 — Optimized Index)
//
// Writes directly into the optimized contacts_search index (5 shards, wildcard
// types, dynamic: false — only explicitly mapped fields are indexed).
// Field mapping ensures person_*/organization_* source fields map to correct
// ES field names (full_name, email, company_city, etc.).
//
// Usage:
//   Fresh:   node indexMongoToEs.js
//   Resume:  node indexMongoToEs.js --resume
//
// Progress saves to tmp/progress_contacts_v5.json. Survives reboot/Ctrl+C.
// ──────────────────────────────────────────────────────────────────────────────
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const esClient = require("../config/elasticsearch");
const fs = require("fs");
const path = require("path");

const BATCH_SIZE = 50000;
const PROGRESS_DIR = path.join(__dirname, "../../tmp");
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const ES_INDEX = "contacts_search";
const COLLECTION = "contacts_v5";

const logger = {
  info:  (m) => console.log(`[${new Date().toLocaleTimeString()}] INFO:  ${m}`),
  warn:  (m) => console.log(`[${new Date().toLocaleTimeString()}] WARN:  ${m}`),
  error: (m) => console.log(`[${new Date().toLocaleTimeString()}] ERROR: ${m}`),
};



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

// ── ES document builder ───────────────────────────────────────────────────────
// Maps MongoDB _source fields (person_*, organization_*) → ES index field names.
// ES index has dynamic: false, so only explicitly mapped fields are indexed.
function buildEsDocument(contactDoc) {
  const src = contactDoc._source || {};
  const esDoc = {};

  // person fields
  esDoc.full_name = src.person_name || src.full_name || "";
  esDoc.email = src.person_email || src.email || "";
  esDoc.title = src.person_title || src.title || src.job_title || "";
  esDoc.linkedin_url = src.person_linkedin_url || src.linkedin_url || "";
  esDoc.seniority = src.person_seniority || src.seniority || "";
  esDoc.mobile_phone = src.person_phone || src.mobile_phone || "";
  esDoc.person_gender = src.person_gender || "";

  // person location
  esDoc.company_city = src.person_location_city || src.company_city || src.city || "";
  esDoc.company_state = src.person_location_state || src.company_state || src.state || "";
  esDoc.company_country = src.person_location_country || src.company_country || src.country || "";
  esDoc.company_postal_code = src.person_location_postal_code || src.company_postal_code || src.postal_code || "";
  esDoc.postal_code = src.person_location_postal_code || src.postal_code || "";

  // email tracking
  esDoc.email_status = src.person_email_status_cd || src.email_status || src.person_email_status || "";

  // organization fields (many share the same name between source and ES)
  esDoc.organization_name = src.organization_name || "";
  esDoc.company_name = src.organization_name || src.company_name || "";
  esDoc.organization_domain = src.organization_domain || "";
  esDoc.company_domain = src.organization_domain || src.company_domain || "";
  esDoc.organization_website_url = src.organization_website_url || "";
  esDoc.company_website = src.organization_website_url || src.company_website || src.website || "";
  esDoc.website = src.organization_website_url || src.website || "";
  esDoc.organization_id = src.organization_id || "";
  esDoc.organization_founded_year = src.organization_founded_year || null;
  esDoc.founded_year = src.organization_founded_year || null;
  esDoc.company_phone = src.organization_phone || src.company_phone || src.person_phone || "";
  esDoc.company_linkedin_url = src.organization_linkedin_url || src.company_linkedin_url || "";
  esDoc.company_address = src.organization_address || src.company_address || "";
  esDoc.sanitized_organization_name_unanalyzed = src.sanitized_organization_name_unanalyzed || "";

  // industry / keywords / technologies
  esDoc.industry = src.organization_industries || src.industry || "";
  esDoc.keywords = src.organization_keywords || src.keywords || "";
  esDoc.technologies = src.organization_current_technologies || src.technologies || "";

  // numeric
  esDoc.employee_count = src.organization_num_current_employees || src.employee_count || null;
  esDoc.employee_range = src.organization_num_current_employees
    ? getEmployeeRange(src.organization_num_current_employees) : "";
  esDoc.revenue = src.organization_revenue_in_thousands_int || src.revenue || null;
  esDoc.revenue_range = src.organization_revenue_in_thousands_int
    ? getRevenueRange(src.organization_revenue_in_thousands_int) : "";
  esDoc.founded_year = src.organization_founded_year || src.founded_year || null;

  // nested job_functions
  if (src.person_functions && Array.isArray(src.person_functions)) {
    esDoc.job_functions = src.person_functions.map(fn =>
      typeof fn === "string" ? { name: fn } : fn
    );
  } else if (src.job_functions) {
    esDoc.job_functions = src.job_functions;
  }

  return esDoc;
}

function getEmployeeRange(count) {
  if (!count) return "";
  if (count <= 10) return "1-10";
  if (count <= 50) return "11-50";
  if (count <= 200) return "51-200";
  if (count <= 500) return "201-500";
  if (count <= 1000) return "501-1000";
  if (count <= 5000) return "1001-5000";
  return "5001+";
}

function getRevenueRange(revThousands) {
  if (!revThousands) return "";
  if (revThousands <= 1000) return "< $1M";
  if (revThousands <= 10000) return "$1M - $10M";
  if (revThousands <= 50000) return "$10M - $50M";
  if (revThousands <= 100000) return "$50M - $100M";
  if (revThousands <= 500000) return "$100M - $500M";
  if (revThousands <= 1000000) return "$500M - $1B";
  return "$1B+";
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

// ── Migration ────────────────────────────────────────────────────────────────
async function runMigration() {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 30000, connectTimeoutMS: 30000 });
  const coll = mongoose.connection.db.collection(COLLECTION);
  const total = await coll.estimatedDocumentCount();
  const startWall = Date.now();

  // Resume?
  const saved = loadProgress(-1);
  let lastId = saved?.lastId || null;
  let indexed = saved?.indexed || 0;
  let errors = saved?.errors || 0;

  if (saved) {
    if (!lastId) {
      logger.info(`Found progress: ${indexed.toLocaleString()} docs indexed. Resuming from beginning (no lastId)`);
    } else {
      logger.info(`Resuming from ${indexed.toLocaleString()} docs (lastId: "${lastId}")`);
    }
  }

  const filter = {};
  if (lastId) filter._id = { $gte: lastId };

  logger.info(`Starting migration ...`);

  const cursor = coll.find(filter, {
    sort: { _id: 1 },
    batchSize: BATCH_SIZE,
    maxTimeMS: 3600000,
    noCursorTimeout: true,
  });
  let batch = [];
  let batchCount = 0;
  let lastLog = Date.now();

  // Graceful shutdown
  const shutdown = async () => {
    logger.info(`\nShutdown — flushing ${(batch.length/2).toLocaleString()} docs ...`);
    if (batch.length > 0) {
      try {
        const res = await bulkWithRetry(batch);
        if (res.errors) errors += res.items.filter(i => i.index?.error).length;
        indexed += batch.length / 2;
      } catch (_) {}
    }
    saveProgress({ lastId, indexed, errors, updatedAt: new Date().toISOString() }, -1);
    logger.info(`Saved at ${indexed.toLocaleString()} docs. Resume with --resume`);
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
        logger.error(`Bulk failed: ${err.message}`);
        saveProgress({ lastId, indexed, errors }, -1);
        await mongoose.disconnect();
        process.exit(1);
      }
      indexed += batch.length / 2;
      batch = [];

      const now = Date.now();
      if (now - lastLog >= 10000) {
        logWorkerProgress(indexed, total, errors, startWall);
        lastLog = now;
      }
      // Save progress every 100 batches
      if (batchCount % 100 === 0) saveProgress({ lastId, indexed, errors }, -1);
    }
  }

  // Flush final batch
  if (batch.length > 0) {
    try {
      const res = await bulkWithRetry(batch);
      if (res.errors) errors += res.items.filter(i => i.index?.error).length;
      indexed += batch.length / 2;
    } catch (err) {
      logger.error(`Final flush failed: ${err.message}`);
      saveProgress({ lastId, indexed, errors }, -1);
      await mongoose.disconnect();
      process.exit(1);
    }
  }

  const elapsed = ((Date.now() - startWall) / 1000).toFixed(1);
  const rate = (indexed / Math.max(elapsed, 1)).toFixed(0);
  logger.info(`DONE — ${indexed.toLocaleString()} docs in ${elapsed}s (${rate} docs/s)`);

  clearProgress(-1);
  await mongoose.disconnect();
  return { indexed, errors };
}

function logWorkerProgress(indexed, total, errors, startTime) {
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const rate = (indexed / Math.max(elapsed, 1)).toFixed(0);
  const pct = total > 0 ? ((indexed / total) * 100).toFixed(2) : "?";
  const left = rate > 0 && total > 0 ? ((total - indexed) / rate / 60).toFixed(1) : "?";
  const bar = "█".repeat(Math.round((indexed / Math.max(total, 1)) * 10)) + "░".repeat(10 - Math.round((indexed / Math.max(total, 1)) * 10));
  logger.info(`${bar} ${indexed.toLocaleString().padStart(total.toLocaleString().length, " ")}/${total.toLocaleString()} (${pct}%) ${rate} docs/s ETA ${left}min err:${errors}`);
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  const doResume = args.includes("--resume");

  // If --resume is passed, just run; progress file will be read automatically
  const esInfo = await esClient.info();
  console.log(`\n[ES] ${esInfo.version.number}  |  Index: ${ES_INDEX}\n`);

  if (doResume) logger.info("Resume mode — reading progress file ...");

  await runMigration();
}

main().catch(err => {
  logger.error(`FATAL: ${err.message}`);
  if (err.meta?.body?.error) logger.error(JSON.stringify(err.meta.body.error).substring(0, 500));
  process.exit(1);
});
