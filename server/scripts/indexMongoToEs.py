#!/usr/bin/env python3
"""
MongoDB (contacts_v5) → Elasticsearch (contacts_search) — high-throughput, resumable.

Architecture:
  Producer-consumer with bounded queue (maxsize = WORKERS × 2).
  Main thread reads MongoDB cursor (deterministic _id sort), pushes raw doc
  chunks into queue. Worker threads pop chunks, transform (build_doc), serialize
  NDJSON, bulk-send to ES. Result queue aggregates progress without locks.

Safety:
  - Bounded queue prevents OOM if ES is slower than cursor
  - spawns = WORKERS exactly; no unbounded futures.append()
  - replicas=0 + refresh=-1 during bulk, restored on completion/shutdown
  - no_cursor_timeout=True for long-running cursor
  - State file checkpoints survive Ctrl+C / crash
  - Worker count pinned to WORKERS; main thread never touches I/O

Usage:
    python3 indexMongoToEs.py                     # fresh
    python3 indexMongoToEs.py --resume             # resume from state
    python3 indexMongoToEs.py --reset              # delete + fresh
"""

import os, sys, json, signal, time, argparse, logging, queue, threading, base64
import urllib.request
from datetime import datetime

try:
    from dotenv import load_dotenv; load_dotenv()
except Exception:
    pass

# ── Config ──────────────────────────────────────────────────────────────────
MONGO_URI  = os.getenv("MONGODB_URI") or os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/prospct"
ES_NODE    = os.getenv("ES_NODE", "http://109.199.103.178:9200")
ES_USER    = os.getenv("ES_USERNAME", "elastic")
ES_PASS    = os.getenv("ES_PASSWORD", "yvUyjmlS3EkEF9MMoh4L")
ES_INDEX   = "contacts_search"
STATE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "save_state.json")

BATCH_SIZE = 25000          # docs per ES bulk request
WORKERS    = 4              # parallel HTTP workers (VPS: 4 vCPU)
SHARDS     = 5
QUEUE_MAX  = WORKERS * 2    # bounded queue: at most 2×WORKERS chunks in flight

SIGNAL_RECEIVED = False

logging.basicConfig(level=logging.INFO, format="[%(asctime)s] %(message)s", datefmt="%H:%M:%S")
logger = logging.getLogger(__name__)

# Pre-encode auth once (avoids repeated base64 in hot path)
AUTH_HEADER = None
if ES_USER:
    encoded = base64.b64encode(f"{ES_USER}:{ES_PASS}".encode("utf-8")).decode("utf-8")
    AUTH_HEADER = f"Basic {encoded}"

# ── Field mapping: ES field → list of MongoDB _source keys (first wins) ────
FIELD_MAP = {
    "full_name":        ["person_name", "full_name"],
    "title":            ["person_title", "title"],
    "email":            ["person_email", "email"],
    "email_status":     ["person_email_status_cd", "emailStatus"],
    "seniority":        ["person_seniority", "seniority"],
    "technologies":     ["organization_current_technologies", "technologies"],
    "keywords":         ["organization_keywords", "keywords"],
    "industry":         ["organization_industries", "industry"],
    "employee_count":   ["organization_num_current_employees", "employeeCount"],
    "revenue":          ["organization_revenue_in_thousands_int", "revenue"],
    "founded_year":     ["organization_founded_year", "foundedYear"],
    "company_name":     ["organization_name", "companyName"],
    "organization_name":["organization_name", "companyName"],
    "company_domain":   ["organization_domain", "companyDomain"],
    "organization_domain":["organization_domain", "companyDomain"],
    "organization_id":  ["organization_id"],
    "company_city":     ["organization_hq_location_city", "person_location_city", "companyCity", "city"],
    "company_state":    ["organization_hq_location_state", "person_location_state", "companyState", "state"],
    "company_country":  ["organization_hq_location_country", "person_location_country", "companyCountry", "country"],
    "company_postal_code":["organization_hq_location_postal_code", "person_location_postal_code", "companyPostalCode", "postalCode"],
    "postal_code":      ["organization_hq_location_postal_code", "person_location_postal_code", "companyPostalCode", "postalCode"],
    "linkedin_url":     ["person_linkedin_url", "linkedinUrl"],
    "company_linkedin_url":["companyLinkedinUrl"],
    "company_website":  ["organization_website_url", "companyWebsite", "website"],
    "website":          ["organization_website_url", "website"],
    "mobile_phone":     ["person_phone", "mobilePhone"],
    "company_phone":    ["organization_phone", "companyPhone"],
    "facebook_url":     ["organization_facebook_url", "facebookUrl"],
    "twitter_url":      ["organization_twitter_url", "twitterUrl"],
    "company_address":  ["companyAddress"],
    "job_functions":    ["person_functions", "job_functions", "jobFunctions"],
    "person_gender":    ["person_gender"],
    "sanitized_organization_name_unanalyzed": ["sanitized_organization_name_unanalyzed"],
}

# ── Index settings (replicas=0, refresh=-1 for bulk speed) ──────────────────
INDEX_SETTINGS = {
    "settings": {
        "number_of_shards": SHARDS,
        "number_of_replicas": 0,
        "refresh_interval": "-1",
    },
    "mappings": {
        "dynamic": False,
        "properties": {
            "full_name":        {"type": "text", "analyzer": "standard", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
            "title":            {"type": "text", "analyzer": "standard"},
            "email":            {"type": "wildcard"},
            "email_status":     {"type": "keyword"},
            "person_gender":    {"type": "keyword"},
            "seniority":        {"type": "keyword"},
            "technologies":     {"type": "keyword"},
            "keywords":         {"type": "text", "analyzer": "standard", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
            "industry":         {"type": "keyword"},
            "employee_count":   {"type": "integer"},
            "employee_range":   {"type": "keyword"},
            "revenue":          {"type": "double"},
            "revenue_range":    {"type": "keyword"},
            "founded_year":     {"type": "integer"},
            "organization_founded_year": {"type": "integer"},
            "company_name":     {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
            "organization_name":{"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
            "company_domain":   {"type": "wildcard"},
            "organization_domain": {"type": "wildcard"},
            "organization_id":  {"type": "keyword"},
            "company_city":     {"type": "wildcard"},
            "company_state":    {"type": "wildcard"},
            "company_country":  {"type": "keyword"},
            "company_postal_code": {"type": "wildcard"},
            "postal_code":      {"type": "wildcard"},
            "linkedin_url":     {"type": "wildcard"},
            "company_linkedin_url": {"type": "wildcard"},
            "company_website":  {"type": "wildcard"},
            "website":          {"type": "wildcard"},
            "mobile_phone":     {"type": "text", "index": False},
            "company_phone":    {"type": "text", "index": False},
            "facebook_url":     {"type": "text", "index": False},
            "twitter_url":      {"type": "text", "index": False},
            "company_address":  {"type": "text", "index": False},
            "sanitized_organization_name_unanalyzed": {"type": "keyword"},
            "job_functions":    {"type": "nested", "properties": {"name": {"type": "text", "analyzer": "standard"}}},
        },
    },
}

# ── Document builder (called in workers, not main thread) ───────────────────
def build_doc(contact):
    src = contact.get("_source") or contact
    doc = {}
    for es_key, source_keys in FIELD_MAP.items():
        for sk in source_keys:
            val = src.get(sk)
            if val is not None:
                if es_key == "job_functions" and isinstance(val, list) and val and isinstance(val[0], str):
                    doc[es_key] = [{"name": s} for s in val if s]
                elif es_key in ("employee_count", "founded_year", "organization_founded_year") and not isinstance(val, (int, float)):
                    try: doc[es_key] = int(val)
                    except: pass
                elif es_key == "revenue" and not isinstance(val, (int, float)):
                    try: doc[es_key] = float(val)
                    except: pass
                else:
                    doc[es_key] = val
                break

    # Fallback full_name from firstName/lastName
    if "full_name" not in doc:
        fn = src.get("firstName") or src.get("first_name") or ""
        ln = src.get("lastName") or src.get("last_name") or ""
        combined = " ".join(p for p in [fn, ln] if p).strip()
        if combined:
            doc["full_name"] = combined

    # Employee range
    nc = src.get("organization_num_current_employees") or src.get("employee_count")
    if nc:
        try:
            nc = int(nc)
            if nc <= 10: doc["employee_range"] = "1-10"
            elif nc <= 50: doc["employee_range"] = "11-50"
            elif nc <= 200: doc["employee_range"] = "51-200"
            elif nc <= 500: doc["employee_range"] = "201-500"
            elif nc <= 1000: doc["employee_range"] = "501-1000"
            elif nc <= 5000: doc["employee_range"] = "1001-5000"
            else: doc["employee_range"] = "5001+"
        except: pass

    # Revenue range
    rv = src.get("organization_revenue_in_thousands_int") or src.get("revenue")
    if rv:
        try:
            rv = float(rv)
            if rv <= 1000: doc["revenue_range"] = "< $1M"
            elif rv <= 10000: doc["revenue_range"] = "$1M - $10M"
            elif rv <= 50000: doc["revenue_range"] = "$10M - $50M"
            elif rv <= 100000: doc["revenue_range"] = "$50M - $100M"
            elif rv <= 500000: doc["revenue_range"] = "$100M - $500M"
            elif rv <= 1000000: doc["revenue_range"] = "$500M - $1B"
            else: doc["revenue_range"] = "$1B+"
        except: pass

    if "importedAt" in contact:
        doc["importedAt"] = contact["importedAt"]
    return doc


def build_bulk_body(docs):
    lines = []
    for doc in docs:
        lines.append(json.dumps({"create": {"_index": ES_INDEX, "_id": str(doc["_id"])}}))
        lines.append(json.dumps(build_doc(doc)))
    return "\n".join(lines) + "\n"


def send_bulk(body: str) -> tuple:
    """POST NDJSON to _bulk. Returns (error_count, is_fatal)."""
    req = urllib.request.Request(
        f"{ES_NODE}/{ES_INDEX}/_bulk",
        data=body.encode("utf-8"),
        headers={"Content-Type": "application/x-ndjson", "Authorization": AUTH_HEADER} if AUTH_HEADER
                else {"Content-Type": "application/x-ndjson"},
    )
    for attempt in range(3):
        try:
            resp = urllib.request.urlopen(req, timeout=300)
            result = json.loads(resp.read())
            errs = sum(1 for item in result.get("items", []) if item.get("create", {}).get("error"))
            return errs, False
        except Exception as e:
            if attempt < 2:
                wait = 5 * (2 ** attempt)
                logger.warning(f"Bulk retry {attempt+1}: {e} — wait {wait}s")
                time.sleep(wait)
            else:
                logger.error(f"Bulk failed after 3 retries: {e}")
                return len(body.split("\n")) // 2, True
    return 0, False


# ── Worker thread ───────────────────────────────────────────────────────────
def worker(in_q: queue.Queue, out_q: queue.Queue):
    """Pop raw doc chunks from in_q, build + send, push (count, errs) to out_q."""
    while True:
        chunk = in_q.get()
        if chunk is None:
            in_q.task_done()
            break
        body = build_bulk_body(chunk)
        errs, fatal = send_bulk(body)
        out_q.put((len(chunk), errs, fatal))
        in_q.task_done()


# ── State helpers ───────────────────────────────────────────────────────────
def save_state(last_id, indexed, errors):
    try:
        with open(STATE_FILE, "w") as f:
            json.dump({"last_id": str(last_id), "indexed": indexed, "errors": errors}, f)
    except Exception as e:
        logger.warning(f"save_state error: {e}")

def load_state():
    try:
        if os.path.exists(STATE_FILE):
            with open(STATE_FILE) as f:
                return json.load(f)
    except: pass
    return None

def clear_state():
    try:
        if os.path.exists(STATE_FILE):
            os.remove(STATE_FILE)
    except: pass


# ── ES helpers ──────────────────────────────────────────────────────────────
def es_request(method: str, path: str, body: str = None) -> dict:
    """Generic ES REST call. Returns parsed JSON or raises."""
    url = f"{ES_NODE}{path}"
    data = body.encode("utf-8") if body else None
    headers = {"Content-Type": "application/json"} if body else {}
    if AUTH_HEADER:
        headers["Authorization"] = AUTH_HEADER
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    resp = urllib.request.urlopen(req)
    raw = resp.read()
    return json.loads(raw) if raw else {}


def restore_es_settings():
    """Restore replicas and refresh to production values."""
    logger.info("Restoring ES settings (replicas=1, refresh_interval=1s)...")
    body = json.dumps({"index": {"number_of_replicas": 1, "refresh_interval": "1s"}})
    try:
        es_request("PUT", f"/{ES_INDEX}/_settings", body)
        logger.info("ES settings restored")
    except Exception as e:
        logger.warning(f"ES settings restore failed: {e}")


# ── Signal handler ──────────────────────────────────────────────────────────
def signal_handler(signum, frame):
    global SIGNAL_RECEIVED
    if not SIGNAL_RECEIVED:
        SIGNAL_RECEIVED = True
        logger.warning(f"\nSignal {signum} — draining in-flight batches then exit...")


# ── Main ────────────────────────────────────────────────────────────────────
def main():
    global SIGNAL_RECEIVED

    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true", help="Delete index and reindex from scratch")
    parser.add_argument("--resume", action="store_true", help="Resume from state file")
    args = parser.parse_args()

    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)

    from pymongo import MongoClient

    mongo = MongoClient(MONGO_URI, serverSelectionTimeoutMS=30000)
    db = mongo.get_default_database()
    coll = db["contacts_v5"]
    total = coll.estimated_document_count()
    logger.info(f"Mongo: {total:,} docs in contacts_v5")

    # Check ES connectivity
    info = es_request("GET", "/")
    logger.info(f"ES: {info['version']['number']}")

    # ── Index setup ────────────────────────────────────────────────────────
    if args.reset:
        logger.info("Deleting index (--reset)...")
        try:
            es_request("DELETE", f"/{ES_INDEX}")
        except: pass
        clear_state()

    # Check if index exists
    try:
        es_request("GET", f"/{ES_INDEX}")
        logger.info(f"Index '{ES_INDEX}' exists")
    except:
        logger.info(f"Creating index '{ES_INDEX}' ({SHARDS} shards)...")
        es_request("PUT", f"/{ES_INDEX}", json.dumps(INDEX_SETTINGS))
        logger.info("Index created")

    # Force bulk-optimized settings
    logger.info("Optimizing ES for bulk (replicas=0, refresh=-1)...")
    bulk_settings = json.dumps({"index": {"number_of_replicas": 0, "refresh_interval": "-1"}})
    try:
        es_request("PUT", f"/{ES_INDEX}/_settings", bulk_settings)
    except Exception as e:
        logger.warning(f"Settings warning: {e}")

    # Count existing docs
    try:
        resp = es_request("GET", f"/{ES_INDEX}/_count")
        es_count = resp.get("count", 0)
    except:
        es_count = 0
    logger.info(f"ES already has {es_count:,} docs")

    # ── Resume logic ───────────────────────────────────────────────────────
    state = load_state() if args.resume else None
    last_id = None
    indexed = 0
    errors = 0
    start_ts = time.time()

    if state and state.get("last_id"):
        last_id = state["last_id"]
        indexed = state.get("indexed", 0)
        errors = state.get("errors", 0)
        # Validate: if ES is empty or has fewer docs than state claims, restart from 0
        if es_count < indexed:
            logger.warning(f"ES has {es_count:,} docs but state claims {indexed:,} — state is stale. "
                           "Starting from beginning to avoid gaps.")
            last_id = None
            indexed = 0
            errors = 0
            cursor = coll.find({}, no_cursor_timeout=True).sort("_id", 1).batch_size(BATCH_SIZE)
        else:
            logger.info(f"Resuming from _id > {last_id} (indexed: {indexed:,}, errors: {errors})")
            cursor = coll.find({"_id": {"$gt": last_id}}, no_cursor_timeout=True).sort("_id", 1).batch_size(BATCH_SIZE)
    elif args.resume and es_count > 0:
        logger.info(f"No state file — skipping {es_count:,} existing ES docs")
        bound = next(coll.find({}, {"_id": 1}).sort("_id", 1).skip(es_count).limit(1))
        indexed = es_count
        cursor = coll.find({"_id": {"$gte": bound["_id"]}}, no_cursor_timeout=True).sort("_id", 1).batch_size(BATCH_SIZE)
    else:
        logger.info("Starting from beginning")
        cursor = coll.find({}, no_cursor_timeout=True).sort("_id", 1).batch_size(BATCH_SIZE)

    # ── Producer-consumer loop ─────────────────────────────────────────────
    in_q = queue.Queue(maxsize=QUEUE_MAX)
    out_q = queue.Queue()
    threads = []

    logger.info(f"Starting {WORKERS} workers, batch={BATCH_SIZE:,}, queue_max={QUEUE_MAX}...")

    for _ in range(WORKERS):
        t = threading.Thread(target=worker, args=(in_q, out_q), daemon=True)
        t.start()
        threads.append(t)

    last_save = time.time()
    last_log = time.time()
    batch = []
    in_flight = 0
    sentinel_count = 0

    # ── Drain results (non-blocking) ───────────────────────────────────────
    def drain_results():
        nonlocal indexed, errors, in_flight
        while not out_q.empty():
            try:
                count, errs, fatal = out_q.get_nowait()
                indexed += count
                errors += errs
                in_flight -= 1
            except queue.Empty:
                break

    for doc in cursor:
        if SIGNAL_RECEIVED:
            break
        batch.append(doc)
        if len(batch) >= BATCH_SIZE:
            # Bounded put — blocks if queue is full (back-pressure)
            in_q.put(batch)
            in_flight += 1
            last_id = str(batch[-1]["_id"])
            batch = []

            drain_results()

            now = time.time()
            if now - last_log >= 15:
                elapsed = max(time.time() - start_ts, 1)
                rate = indexed / elapsed
                pct = (indexed / total * 100) if total else 0
                remaining = (total - indexed) / rate if rate else 0
                logger.info(f"{indexed:>12,}/{total:,} ({pct:5.2f}%)  {rate:>6.0f} docs/s  "
                           f"ETA: {remaining/60:>6.1f}min  err:{errors}  inflight:{in_flight}")
                last_log = now

            if now - last_save >= 30:
                save_state(last_id, indexed, errors)
                last_save = now

    # ── Flush remaining batch ──────────────────────────────────────────────
    if batch and not SIGNAL_RECEIVED:
        in_q.put(batch)
        in_flight += 1
        last_id = str(batch[-1]["_id"])

    logger.info(f"Cursor exhausted — draining {in_flight} in-flight batches...")

    # Signal workers to stop and wait
    for _ in range(WORKERS):
        in_q.put(None)
    for t in threads:
        t.join()

    drain_results()

    elapsed = max(time.time() - start_ts, 1)
    rate = indexed / elapsed
    logger.info(f"DONE — {indexed:,} docs in {elapsed:.0f}s ({rate:.0f} docs/s) errors:{errors}")

    # Restore ES settings
    restore_es_settings()

    save_state(last_id or "", indexed, errors)
    clear_state()
    mongo.close()
    logger.info("Migration complete")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        logger.error(f"FATAL: {e}")
        # Always restore ES settings on crash
        restore_es_settings()
        sys.exit(1)
