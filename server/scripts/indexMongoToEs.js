#!/usr/bin/env node
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const { Client } = require("@elastic/elasticsearch");

const esClient = new Client({
  node: "http://109.199.103.178:9200",
  auth: { username: "elastic", password: "yvUyjmlS3EkEF9MMoh4L" },
  tls: { rejectUnauthorized: false },
  compression: "gzip",
  sniffOnStart: false,
  sniffOnConnectionFault: false,
  maxRetries: 5,
  requestTimeout: 180000,
});
const fs = require("fs");
const path = require("path");

const BATCH_SIZE = 10000;
const PARALLEL = 4;
const PROGRESS_DIR = path.join(__dirname, "../../tmp");
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const ES_INDEX = "contacts_search";
const COLLECTION = "contacts_v5";
const PROGRESS_FILE = path.join(PROGRESS_DIR, "progress_contacts_v5.json");

const logger = {
  info:  (m) => console.log(`[${new Date().toLocaleTimeString()}] INFO:  ${m}`),
  warn:  (m) => console.log(`[${new Date().toLocaleTimeString()}] WARN:  ${m}`),
  error: (m) => console.log(`[${new Date().toLocaleTimeString()}] ERROR: ${m}`),
};

function saveProgress(state) {
  try {
    if (!fs.existsSync(PROGRESS_DIR)) fs.mkdirSync(PROGRESS_DIR, { recursive: true });
    fs.writeFileSync(PROGRESS_FILE, JSON.stringify(state, null, 2));
  } catch (_) {}
}

function loadProgress() {
  try { if (fs.existsSync(PROGRESS_FILE)) return JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf8")); } catch (_) {}
  return null;
}

function clearProgress() {
  try { if (fs.existsSync(PROGRESS_FILE)) fs.unlinkSync(PROGRESS_FILE); } catch (_) {}
}

function buildEsDocument(contactDoc) {
  const src = contactDoc._source || {};
  const esDoc = {};

  esDoc.full_name = src.person_name || src.full_name || "";
  esDoc.email = src.person_email || src.email || "";
  esDoc.title = src.person_title || src.title || src.job_title || "";
  esDoc.linkedin_url = src.person_linkedin_url || src.linkedin_url || "";
  esDoc.seniority = src.person_seniority || src.seniority || "";
  esDoc.mobile_phone = src.person_phone || src.mobile_phone || "";
  esDoc.person_gender = src.person_gender || "";

  esDoc.company_city = src.person_location_city || src.company_city || src.city || "";
  esDoc.company_state = src.person_location_state || src.company_state || src.state || "";
  esDoc.company_country = src.person_location_country || src.company_country || src.country || "";
  esDoc.company_postal_code = src.person_location_postal_code || src.company_postal_code || src.postal_code || "";
  esDoc.postal_code = src.person_location_postal_code || src.postal_code || "";

  esDoc.email_status = src.person_email_status_cd || src.email_status || src.person_email_status || "";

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

  esDoc.industry = src.organization_industries || src.industry || "";
  esDoc.keywords = src.organization_keywords || src.keywords || "";
  esDoc.technologies = src.organization_current_technologies || src.technologies || "";

  esDoc.employee_count = src.organization_num_current_employees || src.employee_count || null;
  esDoc.employee_range = src.organization_num_current_employees
    ? getEmployeeRange(src.organization_num_current_employees) : "";
  esDoc.revenue = src.organization_revenue_in_thousands_int || src.revenue || null;
  esDoc.revenue_range = src.organization_revenue_in_thousands_int
    ? getRevenueRange(src.organization_revenue_in_thousands_int) : "";
  esDoc.founded_year = src.organization_founded_year || src.founded_year || null;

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

async function bulkWithRetry(body, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await esClient.bulk({ body, refresh: false, timeout: "180s" });
    } catch (err) {
      const retryable =
        err.message?.includes("timeout") || err.message?.includes("429") ||
        err.message?.includes("503") || err.message?.includes("es_rejected") ||
        err.message?.includes("socket") || err.message?.includes("ECONNRESET");
      if (retryable && attempt < maxRetries) {
        const wait = Math.min(2000 * Math.pow(2, attempt), 30000);
        logger.warn(`Retry ${attempt}: ${err.message}. Waiting ${wait}ms ...`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw err;
    }
  }
}

async function optimizeEsSettings() {
  logger.info("Optimizing ES for bulk (replicas=0, refresh=-1) ...");
  try {
    await esClient.indices.putSettings({
      index: ES_INDEX,
      body: { index: { number_of_replicas: 0, refresh_interval: "-1", number_of_shards: 5 } }
    });
    logger.info("ES settings optimized for bulk indexing");
  } catch (err) {
    if (!err.message?.includes("index_not_found_exception")) {
      logger.warn(`Could not optimize ES: ${err.message}`);
    }
  }
}

async function restoreEsSettings() {
  logger.info("Restoring ES settings (replicas=1, refresh=30s) ...");
  try {
    await esClient.indices.putSettings({
      index: ES_INDEX,
      body: { index: { number_of_replicas: 1, refresh_interval: "30s" } }
    });
    logger.info("ES settings restored");
  } catch (_) {}
}

async function runMigration() {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 30000, connectTimeoutMS: 30000 });
  const coll = mongoose.connection.db.collection(COLLECTION);
  const total = await coll.estimatedDocumentCount();
  const startWall = Date.now();

  const saved = loadProgress();
  let lastId = saved?.lastId || null;
  let indexed = saved?.indexed || 0;
  let errors = saved?.errors || 0;

  if (saved) {
    const pct = total > 0 ? ((indexed / total) * 100).toFixed(2) : "?";
    if (!lastId) {
      logger.info(`Resume: ${indexed.toLocaleString()}/${total.toLocaleString()} (${pct}%) — restarting cursor`);
    } else {
      logger.info(`Resume: ${indexed.toLocaleString()}/${total.toLocaleString()} (${pct}%) — lastId: ${lastId}`);
    }
  }

  const filter = {};
  if (lastId) filter._id = { $gte: lastId };

  logger.info(`Starting migration: ${total.toLocaleString()} total docs`);

  const cursor = coll.find(filter, {
    sort: { _id: 1 },
    batchSize: BATCH_SIZE,
    maxTimeMS: 3600000,
    noCursorTimeout: true,
  }).project({ _id: 1, _source: 1 });

  const shutdown = async () => {
    logger.info(`\nShutdown — saving progress at ${indexed.toLocaleString()} docs`);
    saveProgress({ lastId, indexed, errors, updatedAt: new Date().toISOString() });
    logger.info(`Saved. Resume with --resume`);
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  let batch = [];
  let docsThisBatch = 0;
  let inFlight = new Set();
  let lastLog = Date.now();
  let lastProgressSave = Date.now();
  let batchCount = 0;

  for await (const doc of cursor) {
    lastId = doc._id;
    const esDoc = buildEsDocument(doc);
    batch.push({ index: { _index: ES_INDEX, _id: String(doc._id) } });
    batch.push(esDoc);
    docsThisBatch++;

    if (docsThisBatch >= BATCH_SIZE) {
      const body = batch;
      batch = [];
      docsThisBatch = 0;
      batchCount++;

      const p = bulkWithRetry(body)
        .then(res => {
          if (res.errors) errors += res.items.filter(i => i.index?.error).length;
          indexed += body.length / 2;
        })
        .catch(err => {
          logger.error(`Bulk failed: ${err.message}`);
          errors += body.length / 2;
        });

      inFlight.add(p);
      p.then(() => inFlight.delete(p));

      if (inFlight.size >= PARALLEL) {
        await Promise.race(inFlight);
      }

      const now = Date.now();
      if (now - lastLog >= 15000) {
        logWorkerProgress(indexed, total, errors, startWall);
        lastLog = now;
      }
      if (now - lastProgressSave >= 60000) {
        saveProgress({ lastId, indexed, errors });
        lastProgressSave = now;
      }
    }
  }

  if (batch.length > 0) {
    try {
      const res = await bulkWithRetry(batch);
      if (res.errors) errors += res.items.filter(i => i.index?.error).length;
      indexed += batch.length / 2;
    } catch (err) {
      logger.error(`Final flush failed: ${err.message}`);
    }
  }

  if (inFlight.size > 0) {
    await Promise.all(inFlight);
  }

  const elapsed = ((Date.now() - startWall) / 1000).toFixed(1);
  const rate = (indexed / Math.max(elapsed, 1)).toFixed(0);
  logger.info(`DONE — ${indexed.toLocaleString()} docs in ${elapsed}s (${rate} docs/s) err:${errors}`);

  clearProgress();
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

async function main() {
  const args = process.argv.slice(2);
  const doResume = args.includes("--resume");

  const esInfo = await esClient.info();
  console.log(`\n[ES] ${esInfo.version.number}  |  Index: ${ES_INDEX}\n`);

  if (doResume) logger.info("Resume mode");
  await optimizeEsSettings();
  await runMigration();
  await restoreEsSettings();
}

main().catch(async err => {
  logger.error(`FATAL: ${err.message}`);
  if (err.meta?.body?.error) logger.error(JSON.stringify(err.meta.body.error).substring(0, 500));
  await restoreEsSettings();
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
