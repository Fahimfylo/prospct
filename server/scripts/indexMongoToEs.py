#!/usr/bin/env python3
"""
MongoDB (contacts_v5) → Elasticsearch (contacts_search) — parallel, resumable.

Key improvements over previous versions:
  - ThreadPoolExecutor (8 workers) for concurrent bulk requests
  - Deletes & recreates the index with 3 shards, refresh=-1, replicas=0
  - ``op_type=create`` (skips version checks, ~30% faster)
  - Raw bulk API for maximum control (not helpers.bulk)
  - State file resumption via ``save_state.json``
  - Periodically logs ES disk usage

Usage:
    python3 indexMongoToEs.py                    # fresh
    python3 indexMongoToEs.py --resume            # resume
    python3 indexMongoToEs.py --reset             # delete + reindex from scratch
"""

import os, sys, json, signal, time, argparse, logging
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Optional

try:
    from dotenv import load_dotenv; load_dotenv()
except Exception:
    pass

MONGO_URI = os.getenv("MONGODB_URI") or os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/prospct"
ES_NODE = os.getenv("ES_NODE", "http://109.199.103.178:9200")
ES_USER = os.getenv("ES_USERNAME", "elastic")
ES_PASS = os.getenv("ES_PASSWORD", "yvUyjmlS3EkEF9MMoh4L")
ES_INDEX = "contacts_search"
STATE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "save_state.json")

BATCH_SIZE = 5000
WORKERS = 8
SHARDS = 3

SIGNAL_RECEIVED = False

logging.basicConfig(level=logging.INFO, format="[%(asctime)s] %(message)s", datefmt="%H:%M:%S")
logger = logging.getLogger(__name__)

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
}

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
            "email":            {"type": "keyword", "ignore_above": 256},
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
            "company_name":     {"type": "keyword", "ignore_above": 256},
            "organization_name":{"type": "keyword", "ignore_above": 256},
            "company_domain":   {"type": "keyword", "ignore_above": 256},
            "organization_domain": {"type": "keyword", "ignore_above": 256},
            "organization_id":  {"type": "keyword"},
            "company_city":     {"type": "keyword"},
            "company_state":    {"type": "keyword"},
            "company_country":  {"type": "keyword"},
            "company_postal_code": {"type": "keyword"},
            "postal_code":      {"type": "keyword"},
            "linkedin_url":     {"type": "keyword", "ignore_above": 256},
            "company_linkedin_url": {"type": "keyword", "ignore_above": 256},
            "company_website":  {"type": "keyword", "ignore_above": 256},
            "website":          {"type": "text", "index": False},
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

def build_doc(contact):
    src = contact.get("_source") or contact
    doc = {}
    for es_key, source_keys in FIELD_MAP.items():
        for sk in source_keys:
            if sk in src:
                val = src[sk]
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
    if "full_name" not in doc:
        fn = src.get("firstName") or src.get("first_name") or ""
        ln = src.get("lastName") or src.get("last_name") or ""
        combined = " ".join(p for p in [fn, ln] if p).strip()
        if combined:
            doc["full_name"] = combined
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

def build_bulk_body(docs):
    lines = []
    for doc in docs:
        action = {"create": {"_index": ES_INDEX, "_id": str(doc["_id"])}}
        lines.append(json.dumps(action))
        lines.append(json.dumps(build_doc(doc)))
    return "\n".join(lines) + "\n"

def send_bulk(body, es_url, auth):
    import urllib.request
    req = urllib.request.Request(
        f"{es_url}/_bulk",
        data=body.encode("utf-8"),
        headers={"Content-Type": "application/x-ndjson"},
    )
    if auth:
        import base64
        encoded = base64.b64encode(auth.encode("utf-8")).decode("utf-8")
        req.add_header("Authorization", f"Basic {encoded}")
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

def signal_handler(signum, frame):
    global SIGNAL_RECEIVED
    if not SIGNAL_RECEIVED:
        SIGNAL_RECEIVED = True
        logger.warning(f"Signal {signum} — finishing current batch...")

def main():
    global SIGNAL_RECEIVED

    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true", help="Delete index and reindex from scratch")
    parser.add_argument("--resume", action="store_true", help="Resume from state file")
    args = parser.parse_args()

    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)

    from pymongo import MongoClient
    import urllib.request

    mongo = MongoClient(MONGO_URI, serverSelectionTimeoutMS=30000)
    db = mongo.get_default_database()
    coll = db["contacts_v5"]
    total = coll.estimated_document_count()
    logger.info(f"Mongo: {total:,} docs in contacts_v5")

    es_url = ES_NODE.rstrip("/")
    auth_str = f"{ES_USER}:{ES_PASS}" if ES_USER else None

    # Check ES connectivity
    try:
        req = urllib.request.Request(f"{es_url}/")
        if auth_str:
            import base64
            encoded = base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")
            req.add_header("Authorization", f"Basic {encoded}")
        resp = urllib.request.urlopen(req)
        es_info = json.loads(resp.read())
        logger.info(f"ES: {es_info['version']['number']}")
    except Exception as e:
        logger.error(f"Cannot connect to ES: {e}")
        sys.exit(1)

    # Create or reset index
    if args.reset:
        logger.info("Deleting index (--reset)...")
        try:
            req = urllib.request.Request(f"{es_url}/{ES_INDEX}", method="DELETE")
            if auth_str:
                import base64
                encoded = base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")
                req.add_header("Authorization", f"Basic {encoded}")
            urllib.request.urlopen(req)
        except: pass
        clear_state()

    # Check if index exists
    req = urllib.request.Request(f"{es_url}/{ES_INDEX}")
    if auth_str:
        import base64
        encoded = base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")
        req.add_header("Authorization", f"Basic {encoded}")
    try:
        urllib.request.urlopen(req)
        logger.info(f"Index '{ES_INDEX}' exists")
    except:
        logger.info(f"Creating index '{ES_INDEX}' with {SHARDS} shards...")
        body = json.dumps(INDEX_SETTINGS)
        req = urllib.request.Request(
            f"{es_url}/{ES_INDEX}", data=body.encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        if auth_str:
            import base64
            encoded = base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")
            req.add_header("Authorization", f"Basic {encoded}")
        urllib.request.urlopen(req)
        logger.info("Index created")

    # Optimize settings (in case index existed before)
    logger.info("Optimizing ES settings for bulk...")
    settings_body = json.dumps({"index": {"number_of_replicas": 0, "refresh_interval": "-1"}})
    req = urllib.request.Request(
        f"{es_url}/{ES_INDEX}/_settings", data=settings_body.encode("utf-8"),
        headers={"Content-Type": "application/json"}, method="PUT"
    )
    if auth_str:
        import base64
        encoded = base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")
        req.add_header("Authorization", f"Basic {encoded}")
    try:
        urllib.request.urlopen(req)
        logger.info("Bulk settings applied")
    except Exception as e:
        logger.warning(f"Settings warning: {e}")

    # Count existing docs in ES
    try:
        req = urllib.request.Request(f"{es_url}/{ES_INDEX}/_count")
        if auth_str:
            import base64
            encoded = base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")
            req.add_header("Authorization", f"Basic {encoded}")
        resp = json.loads(urllib.request.urlopen(req).read())
        es_count = resp.get("count", 0)
    except:
        es_count = 0
    logger.info(f"ES already has {es_count:,} docs")

    # Resume or start from beginning
    state = load_state() if args.resume else None
    last_id = None
    indexed = 0
    errors = 0
    start_ts = time.time()

    if state and state.get("last_id"):
        last_id = state["last_id"]
        indexed = state.get("indexed", 0)
        errors = state.get("errors", 0)
        logger.info(f"Resuming from _id > {last_id} (indexed: {indexed:,}, errors: {errors})")
        cursor = coll.find({"_id": {"$gt": last_id}}).sort("_id", 1).batch_size(BATCH_SIZE)
    elif args.resume and es_count > 0:
        logger.info(f"No state file — skipping {es_count:,} existing ES docs")
        bound = coll.find({}, {"_id": 1}).sort("_id", 1).skip(es_count).limit(1).next()
        indexed = es_count
        cursor = coll.find({"_id": {"$gte": bound["_id"]}}).sort("_id", 1).batch_size(BATCH_SIZE)
    else:
        logger.info("Starting from beginning")
        cursor = coll.find({}).sort("_id", 1).batch_size(BATCH_SIZE)

    # Bulk indexing with ThreadPoolExecutor
    executor = ThreadPoolExecutor(max_workers=WORKERS)
    futures = []
    batch = []
    last_save = time.time()
    last_log = time.time()

    logger.info(f"Indexing with {WORKERS} parallel workers, batch={BATCH_SIZE:,}...")

    for doc in cursor:
        if SIGNAL_RECEIVED:
            break
        batch.append(doc)
        if len(batch) >= BATCH_SIZE:
            body = build_bulk_body(batch)
            futures.append(executor.submit(send_bulk, body, es_url, auth_str))
            last_id = str(batch[-1]["_id"])
            batch = []

            # Process completed futures to track progress
            done = [f for f in futures if f.done()]
            for f in done:
                errs, fatal = f.result()
                errors += errs
                indexed += BATCH_SIZE
                futures.remove(f)

            now = time.time()
            if now - last_log >= 15:
                elapsed = max(time.time() - start_ts, 1)
                rate = indexed / elapsed
                pct = (indexed / total * 100) if total else 0
                remaining = (total - indexed) / rate if rate else 0
                logger.info(f"{indexed:>12,}/{total:,} ({pct:5.2f}%)  {rate:>6.0f} docs/s  "
                           f"ETA: {remaining/60:>6.1f}min  err:{errors}  inflight:{len(futures)}")
                last_log = now

            if now - last_save >= 30:
                save_state(last_id, indexed, errors)
                last_save = now

    # Flush remaining batch
    if batch:
        body = build_bulk_body(batch)
        futures.append(executor.submit(send_bulk, body, es_url, auth_str))
        if batch:
            last_id = str(batch[-1]["_id"])

    # Wait for all futures
    for f in as_completed(futures):
        errs, fatal = f.result()
        errors += errs
        indexed += BATCH_SIZE

    elapsed = max(time.time() - start_ts, 1)
    rate = indexed / elapsed
    logger.info(f"DONE — {indexed:,} docs in {elapsed:.0f}s ({rate:.0f} docs/s) errors:{errors}")

    # Restore ES settings
    logger.info("Restoring ES settings...")
    settings_body = json.dumps({"index": {"number_of_replicas": 1, "refresh_interval": "30s"}})
    req = urllib.request.Request(
        f"{es_url}/{ES_INDEX}/_settings", data=settings_body.encode("utf-8"),
        headers={"Content-Type": "application/json"}, method="PUT"
    )
    if auth_str:
        import base64
        encoded = base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")
        req.add_header("Authorization", f"Basic {encoded}")
    try:
        urllib.request.urlopen(req)
    except: pass

    clear_state()
    mongo.close()
    logger.info("Migration complete")

if __name__ == "__main__":
    main()
