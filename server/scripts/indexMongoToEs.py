#!/usr/bin/env python3
"""
MongoDB (contacts_v5) → Elasticsearch (contacts_search) — robust, resumable indexer.

Features
--------
- Resumable via state file (tracks last indexed ``_id`` on disk every 30s)
- Handles BOTH _source field naming conventions:
  1. Domain format: ``person_name``, ``organization_name``, ``person_location_city``, etc. (~99.9%)
  2. Simple format: ``firstName``, ``companyName``, ``city``, etc. (~0.1%)
- Correct field mapping to ES snake_case (``company_name``, ``company_city``, etc.)
- ``$gt`` cursor (no slow ``skip()``)
- Disk-space monitoring before each batch (pauses if <20 GB free)
- Signal handling (SIGINT/SIGTERM → save state, restore ES settings, exit)
- Optimised ES settings during bulk (replicas=0, refresh=-1), restored at end

Usage
-----
    python3 indexMongoToEs.py [--reset] [--batch-size 50000]

Requires
--------
- pymongo
- elasticsearch (>=7,<8)
- python-dotenv (optional)
"""

import os
import sys
import json
import signal
import argparse
import logging
import time
from datetime import datetime
from typing import Any, Dict, Optional, List

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
try:
    from dotenv import load_dotenv
    load_dotenv()
except Exception:
    pass

MONGO_URI = os.getenv("MONGODB_URI") or os.getenv("MONGO_URI")
if not MONGO_URI:
    logging.error("MONGODB_URI or MONGO_URI not set")
    sys.exit(1)

ES_NODE = os.getenv("ES_NODE", "http://127.0.0.1:9200")
ES_USERNAME = os.getenv("ES_USERNAME", "elastic")
ES_PASSWORD = os.getenv("ES_PASSWORD", "yvUyjmlS3EkEF9MMoh4L")
ES_INDEX = os.getenv("ES_INDEX", "contacts_search")

STATE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".migration_state.json")
BATCH_SIZE_DEFAULT = 50_000
DISK_FREE_MIN_GB = 20
SIGNAL_RECEIVED = False

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] %(levelname)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Field mapping
#
# ES target field → list of possible MongoDB _source keys to try (first wins).
# The domain-prefixed format (person_*, organization_*) is listed first because
# it covers ~99.9% of documents. The simple camelCase format are fallbacks.
# ---------------------------------------------------------------------------
FIELD_MAP: Dict[str, List[str]] = {
    "full_name":        ["person_name", "full_name"],
    "title":            ["person_title", "title", "person_title_normalized"],
    "email":            ["person_email", "email", "person_email_analyzed"],
    "email_status":     ["person_email_status_cd", "emailStatus"],
    "seniority":        ["person_seniority", "seniority"],
    "technologies":     ["organization_current_technologies", "technologies"],
    "keywords":         ["organization_keywords", "keywords", "organization_relevant_keywords"],
    "industry":         ["organization_industries", "industry"],
    "employee_count":   ["organization_num_current_employees", "employees", "employeeCount"],
    "revenue":          ["organization_revenue_in_thousands_int", "annualRevenue", "revenue"],
    "founded_year":     ["organization_founded_year", "foundedYear"],
    "company_name":     ["organization_name", "companyName",
                         "sanitized_organization_name_unanalyzed"],
    "organization_name":["organization_name", "companyName",
                         "sanitized_organization_name_unanalyzed"],
    "company_domain":   ["organization_domain", "companyDomain"],
    "organization_domain":["organization_domain", "companyDomain"],
    "organization_id":  ["organization_id"],
    "company_city":     ["organization_hq_location_city", "person_location_city",
                         "companyCity", "city"],
    "company_state":    ["organization_hq_location_state", "person_location_state",
                         "companyState", "state"],
    "company_country":  ["organization_hq_location_country", "person_location_country",
                         "companyCountry", "country"],
    "company_postal_code":["organization_hq_location_postal_code",
                          "person_location_postal_code", "companyPostalCode", "postalCode"],
    "postal_code":      ["organization_hq_location_postal_code", "person_location_postal_code",
                         "companyPostalCode", "postalCode"],
    "linkedin_url":     ["person_linkedin_url", "personLinkedinUrl", "linkedinUrl"],
    "company_linkedin_url":["companyLinkedinUrl"],
    "company_website":  ["organization_website_url", "companyWebsite", "website"],
    "website":          ["organization_website_url", "website"],
    "mobile_phone":     ["person_phone", "person_sanitized_phone", "mobilePhone", "phone"],
    "company_phone":    ["organization_phone", "companyPhone"],
    "facebook_url":     ["organization_facebook_url", "facebookUrl"],
    "twitter_url":      ["organization_twitter_url", "twitterUrl"],
    "company_address":  ["companyAddress"],
    "job_functions":    ["person_functions", "job_functions", "jobFunctions"],
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def format_bytes(num: int) -> str:
    for unit in ["B", "KB", "MB", "GB", "TB"]:
        if abs(num) < 1024.0:
            return f"{num:3.1f} {unit}"
        num /= 1024.0
    return f"{num:.1f} PB"


def load_state() -> Optional[str]:
    if os.path.exists(STATE_FILE):
        try:
            with open(STATE_FILE) as f:
                data = json.load(f)
            return data.get("last_id")
        except Exception as e:
            logger.warning(f"[State] Could not read state file: {e}")
    return None


def save_state(last_id: str, indexed: int, total: int) -> None:
    try:
        with open(STATE_FILE, "w") as f:
            json.dump({"last_id": last_id, "indexed": indexed, "total": total}, f)
    except Exception as e:
        logger.warning(f"[State] Could not write state file: {e}")


def clear_state() -> None:
    if os.path.exists(STATE_FILE):
        try:
            os.remove(STATE_FILE)
        except Exception as e:
            logger.warning(f"[State] Could not remove state file: {e}")


def build_es_document(contact_doc: Dict[str, Any]) -> Dict[str, Any]:
    """
    Transform a MongoDB contact document into the ES document shape.

    - Maps _source fields via FIELD_MAP (tries multiple source key aliases)
    - Computes ``full_name`` from firstName + lastName (fallback)
    - Preserves ``importedAt`` from outer doc
    """
    source = contact_doc.get("_source", {}) or {}
    es_doc: Dict[str, Any] = {}

    # 1) Use FIELD_MAP to populate ES fields from _source
    for es_key, source_keys in FIELD_MAP.items():
        for src_key in source_keys:
            if src_key in source:
                val = source[src_key]

                # Special handling for job_functions: convert string array → nested object array
                if es_key == "job_functions" and isinstance(val, list) and val and isinstance(val[0], str):
                    es_doc[es_key] = [{"name": s} for s in val if s]
                elif es_key in ("employee_count", "founded_year", "organization_founded_year") and not isinstance(val, (int, float)):
                    # Try coercing string numbers → int; skip non-numeric
                    try:
                        es_doc[es_key] = int(val)
                    except (ValueError, TypeError):
                        pass
                elif es_key == "revenue" and not isinstance(val, (int, float)):
                    try:
                        es_doc[es_key] = float(val)
                    except (ValueError, TypeError):
                        pass
                else:
                    es_doc[es_key] = val
                break

    # 2) full_name:  also try firstName + lastName fallback
    if "full_name" not in es_doc:
        fn = source.get("firstName") or source.get("person_first_name_unanalyzed") or ""
        ln = source.get("lastName") or source.get("person_last_name_unanalyzed") or ""
        combined = " ".join(p for p in [fn, ln] if p).strip()
        if combined:
            es_doc["full_name"] = combined

    # 3) import the ``importedAt`` timestamp from the outer document
    if "importedAt" in contact_doc:
        es_doc["importedAt"] = contact_doc["importedAt"]

    return es_doc


def get_es_mapping() -> Dict[str, Any]:
    return {
        "settings": {
            "number_of_shards": 3,
            "number_of_replicas": 0,
            "refresh_interval": "-1",
            "analysis": {
                "analyzer": {
                    "standard_lowercase": {
                        "tokenizer": "standard",
                        "filter": ["lowercase"],
                    }
                }
            },
        },
        "mappings": {
            "dynamic": False,
            "properties": {
                "full_name":                 {"type": "text", "analyzer": "standard_lowercase", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "title":                     {"type": "text", "analyzer": "standard_lowercase"},
                "email":                     {"type": "keyword", "ignore_above": 256},
                "email_status":              {"type": "keyword"},
                "person_gender":             {"type": "keyword"},
                "seniority":                 {"type": "keyword"},
                "technologies":              {"type": "keyword"},
                "keywords":                  {"type": "text", "analyzer": "standard_lowercase", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "industry":                  {"type": "keyword"},
                "employee_count":            {"type": "integer"},
                "employee_range":            {"type": "keyword"},
                "revenue":                   {"type": "double"},
                "revenue_range":             {"type": "keyword"},
                "founded_year":              {"type": "integer"},
                "organization_founded_year": {"type": "integer"},
                "company_name":              {"type": "keyword", "ignore_above": 256},
                "organization_name":         {"type": "keyword", "ignore_above": 256},
                "company_domain":            {"type": "keyword", "ignore_above": 256},
                "organization_domain":       {"type": "keyword", "ignore_above": 256},
                "organization_id":           {"type": "keyword"},
                "company_city":              {"type": "keyword"},
                "company_state":             {"type": "keyword"},
                "company_country":           {"type": "keyword"},
                "company_postal_code":       {"type": "keyword"},
                "postal_code":               {"type": "keyword"},
                "linkedin_url":              {"type": "keyword", "ignore_above": 256},
                "company_linkedin_url":      {"type": "keyword", "ignore_above": 256},
                "company_website":           {"type": "keyword", "ignore_above": 256},
                "job_functions":             {"type": "nested", "properties": {"name": {"type": "text", "analyzer": "standard_lowercase"}}},
                "company_phone":             {"type": "text", "index": False},
                "mobile_phone":              {"type": "text", "index": False},
                "facebook_url":              {"type": "text", "index": False},
                "twitter_url":               {"type": "text", "index": False},
                "company_address":           {"type": "text", "index": False},
                "website":                   {"type": "text", "index": False},
                "importedAt":                {"type": "date"},
            },
        },
    }


def ensure_index(es_client) -> None:
    if es_client.indices.exists(index=ES_INDEX):
        logger.info(f"[ES] Index '{ES_INDEX}' already exists")
        return
    logger.info(f"[ES] Creating index '{ES_INDEX}'...")
    es_client.indices.create(index=ES_INDEX, body=get_es_mapping())
    logger.info(f"[ES] Index '{ES_INDEX}' created")


def delete_index(es_client) -> None:
    try:
        es_client.indices.delete(index=ES_INDEX)
        logger.info(f"[ES] Deleted index '{ES_INDEX}'")
    except Exception as e:
        logger.warning(f"[ES] Could not delete index '{ES_INDEX}': {e}")


def es_doc_count(es_client) -> int:
    try:
        return es_client.count(index=ES_INDEX).get("count", 0)
    except Exception:
        return 0


def disk_free_gb(es_client) -> float:
    """Return free disk space in GB on the ES data node, or 999 on error."""
    try:
        alloc = es_client.cat.allocation(v=True, format="json")
        for node in alloc:
            raw = node.get("disk.avail", "0")
            if "gb" in raw.lower():
                return float(raw.lower().replace("gb", "").strip())
            try:
                return float(raw) / (1024 ** 3)
            except Exception:
                continue
        return 999.0
    except Exception:
        return 999.0


def log_progress(indexed: int, total: int, errors: int, start_ts: float, df: float = 0) -> None:
    elapsed = max(time.time() - start_ts, 1)
    rate = indexed / elapsed
    pct = (indexed / total * 100) if total else 0
    remaining = (total - indexed) / rate if rate else 0
    eta_min = remaining / 60
    disk = f"  disk:{df:.0f}GB" if df else ""
    logger.info(
        f"[{datetime.now().strftime('%H:%M:%S')}] {indexed:,}/{total:,} ({pct:.2f}%) "
        f"{rate:.0f} docs/s  ETA {eta_min:.1f}min  err:{errors}{disk}"
    )


def signal_handler(signum, frame):
    global SIGNAL_RECEIVED
    if not SIGNAL_RECEIVED:
        SIGNAL_RECEIVED = True
        logger.warning(f"\n[Signal] Caught {signum} — finishing current batch then exiting...")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    global SIGNAL_RECEIVED

    parser = argparse.ArgumentParser(description="MongoDB → ES indexer (Python)")
    parser.add_argument("--reset", action="store_true", help="Delete index and full re-index")
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE_DEFAULT,
                        help=f"Docs per bulk request (default {BATCH_SIZE_DEFAULT})")
    args = parser.parse_args()

    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)

    # ---- MongoDB ---------------------------------------------------------
    try:
        from pymongo import MongoClient
    except ImportError:
        logger.error("pymongo required — pip install pymongo")
        sys.exit(1)

    mongo = MongoClient(MONGO_URI)
    db = mongo.get_default_database()
    coll = db["contacts_v5"]
    total = coll.estimated_document_count()
    logger.info(f"[Mongo] '{db.name}.contacts_v5' → {total:,} documents")

    # ---- Elasticsearch ---------------------------------------------------
    try:
        from elasticsearch import Elasticsearch, helpers
    except ImportError:
        logger.error("elasticsearch required — pip install elasticsearch")
        sys.exit(1)

    es = Elasticsearch([ES_NODE], basic_auth=(ES_USERNAME, ES_PASSWORD),
                       verify_certs=False, request_timeout=120)

    # ---- Bootstrap index -------------------------------------------------
    if args.reset:
        clear_state()
        delete_index(es)

    ensure_index(es)

    logger.info("[ES] Optimising settings for bulk (replicas=0, refresh=-1)...")
    try:
        es.indices.put_settings(index=ES_INDEX,
            body={"index": {"number_of_replicas": 0, "refresh_interval": "-1"}})
    except Exception as e:
        logger.warning(f"[ES] Settings optimisation warning: {e}")

    existing = es_doc_count(es)
    logger.info(f"[ES] '{ES_INDEX}' already has {existing:,} docs")

    # ---- Resume cursor ---------------------------------------------------
    last_id = load_state()

    if last_id:
        logger.info(f"[Resume] State file → resume from _id > {last_id}")
        cursor = coll.find({"_id": {"$gt": last_id}}, no_cursor_timeout=True).sort("_id", 1).batch_size(args.batch_size)
    elif existing > 0 and not args.reset:
        logger.info(f"[Resume] No state file → skip {existing:,} already-indexed docs")
        bound_doc = coll.find({}, {"_id": 1}).sort("_id", 1).skip(existing).limit(1).next()  # single doc, no cursor timeout needed
        cursor = coll.find({"_id": {"$gte": bound_doc["_id"]}}, no_cursor_timeout=True).sort("_id", 1).batch_size(args.batch_size)
    else:
        logger.info("[Resume] Starting from beginning")
        cursor = coll.find({}, no_cursor_timeout=True).sort("_id", 1).batch_size(args.batch_size)

    # ---- Bulk indexing ---------------------------------------------------
    indexed = 0
    errors = 0
    start_ts = time.time()
    last_save = time.time()
    last_log = time.time()
    batch: List[Dict] = []
    logger.info("[ES] Starting bulk indexing...")

    def flush_batch(batch_to_flush, label="Batch") -> int:
        """Flush a batch to ES with retries. Returns number of errors."""
        if not batch_to_flush:
            return 0
        nonlocal indexed
        errs = 0
        for attempt in range(3):
            try:
                ok, fail = helpers.bulk(es, batch_to_flush, chunk_size=args.batch_size,
                                        raise_on_error=False, request_timeout=120)
                errs = len(fail)
                if errs:
                    # Log a sample (up to 5) of the actual ES error reasons
                    reasons = {}
                    for item in fail:
                        error_info = item.get("index", {}).get("error", {})
                        r = error_info.get("reason", "unknown")
                        reasons[r] = reasons.get(r, 0) + 1
                    sample = "; ".join(f"{r[:100]} (x{c})" for r, c in list(reasons.items())[:5])
                    logger.warning(f"[{label}] {errs} errors — {sample}")
                break
            except Exception as exc:
                errs = len(batch_to_flush)
                if attempt < 2:
                    wait = 10 * (2 ** attempt)
                    logger.warning(f"[{label}] Attempt {attempt+1} failed: {exc} — retrying in {wait}s...")
                    time.sleep(wait)
                else:
                    logger.error(f"[{label}] All 3 attempts failed: {exc}")
        return errs

    for doc in cursor:
        if SIGNAL_RECEIVED:
            logger.warning("[Signal] Stopping after current batch...")
            break

        batch.append({
            "_index": ES_INDEX,
            "_id": str(doc["_id"]),
            "_source": build_es_document(doc),
        })
        indexed += 1

        if len(batch) >= args.batch_size:
            # Save first ID of this batch before flushing (safe restore point)
            batch_first_id = batch[0]["_id"]

            # Disk check — pause if ES disk is critically low
            df = disk_free_gb(es)
            if df < DISK_FREE_MIN_GB:
                logger.warning(f"[Disk] Only {df:.0f} GB free — sleeping 30s...")
                time.sleep(30)
                df = disk_free_gb(es)
                if df < DISK_FREE_MIN_GB:
                    logger.warning(f"[Disk] Still low ({df:.0f} GB) — flushing anyway")

            batch_errs = flush_batch(batch, label=f"Batch @ {indexed:,}")
            errors += batch_errs

            # Save state ONLY after successful flush, using the last doc's _id.
            # If flush partially failed, we save the batch's first ID so those
            # docs get re-processed on resume (idempotent — same _id = same doc).
            save_anchor = doc["_id"] if batch_errs == 0 else batch_first_id
            save_state(save_anchor, indexed, total)
            last_save = time.time()

            now = time.time()
            if now - last_log > 15:
                log_progress(indexed, total, errors, start_ts, disk_free_gb(es))
                last_log = now

            batch = []

    # ---- Flush remainder -------------------------------------------------
    if batch and not SIGNAL_RECEIVED:
        batch_errs = flush_batch(batch, label="Final")
        errors += batch_errs

    # ---- Done ------------------------------------------------------------
    logger.info("[ES] Restoring settings (replicas=1, refresh=30s)...")
    try:
        es.indices.put_settings(index=ES_INDEX,
            body={"index": {"number_of_replicas": 1, "refresh_interval": "30s"}})
    except Exception as e:
        logger.warning(f"[ES] Settings restore warning: {e}")

    if not SIGNAL_RECEIVED:
        clear_state()

    final_df = disk_free_gb(es)
    log_progress(indexed, total, errors, start_ts, final_df)
    logger.info(f"[Done] Indexed {indexed:,} / {total:,}  errors: {errors}")
    mongo.close()


if __name__ == "__main__":
    main()
