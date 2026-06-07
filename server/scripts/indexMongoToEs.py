#!/usr/bin/env python3
"""MongoDB → Elasticsearch indexing script (Python version)

This script mirrors the existing Node.js `scripts/indexMongoToEs.js` functionality but
is written in Python. It reads all documents from the `contacts_v5` collection and
indexes them into the Elasticsearch index `contacts_search` using the same mapping
as the Node implementation.

Features
- Reads MongoDB connection string from ``MONGODB_URI`` or ``MONGO_URI``.
- Reads Elasticsearch connection configuration from ``ES_NODE``, ``ES_USERNAME`` and ``ES_PASSWORD``.
- Optional ``--reset`` flag deletes the target index before indexing.
- Supports a configurable ``--batch-size`` (default 10 000).
- Resumes indexing by skipping documents that are already present in the target
  index (based on the current document count).
- Provides simple progress logging (indexed/total, rate, ETA, errors).
"""

import os
import sys
import argparse
import logging
import time
from datetime import datetime
from typing import Any, Dict, List

# Optional: load a .env file if present (the project already uses dotenv in Node).
try:
    from dotenv import load_dotenv
    load_dotenv()
except Exception:
    # dotenv is not mandatory – continue if it is not installed.
    pass

# ---------------------------------------------------------------------------
# Configuration (environment variables with sensible defaults)
# ---------------------------------------------------------------------------
MONGO_URI = os.getenv("MONGODB_URI") or os.getenv("MONGO_URI")
if not MONGO_URI:
    logging.error("MongoDB connection URI not defined (MONGODB_URI or MONGO_URI).")
    sys.exit(1)

ES_NODE = os.getenv("ES_NODE", "http://109.199.103.178:9200")
ES_USERNAME = os.getenv("ES_USERNAME", "elastic")
ES_PASSWORD = os.getenv("ES_PASSWORD", "yvUyjmlS3EkEF9MMoh4L")
ES_INDEX = os.getenv("ES_INDEX", "contacts_search")

BATCH_SIZE_DEFAULT = 10_000

# ---------------------------------------------------------------------------
# Set up logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] %(levelname)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Helper functions
# ---------------------------------------------------------------------------
def format_bytes(num: int) -> str:
    """Human readable byte size."""
    for unit in ["B", "KB", "MB", "GB", "TB"]:
        if abs(num) < 1024.0:
            return f"{num:3.1f} {unit}"
        num /= 1024.0
    return f"{num:.1f} PB"

def build_es_document(contact_doc: Dict[str, Any]) -> Dict[str, Any]:
    """Transform a MongoDB contact document into the shape expected by ES.

    The Node version merges the ``_source`` field (when present) and builds a
    ``full_name`` field from first/last name parts.
    """
    source = contact_doc.get("_source", {})
    es_doc = dict(source)  # shallow copy

    # Build full_name from possible name fields.
    first_name = source.get("firstName") or source.get("first_name") or ""
    last_name = source.get("lastName") or source.get("last_name") or ""
    full_name = " ".join(part for part in [first_name, last_name] if part).strip()
    if not full_name and source.get("full_name"):
        full_name = source["full_name"]
    if full_name:
        es_doc["full_name"] = full_name

    # Preserve ``importedAt`` – the Node script copies it from the outer doc.
    if "importedAt" not in es_doc and "importedAt" in contact_doc:
        es_doc["importedAt"] = contact_doc["importedAt"]
    return es_doc

def get_es_mapping() -> Dict[str, Any]:
    """Return the Elasticsearch index mapping identical to the Node script.
    """
    return {
        "settings": {
            "number_of_shards": 5,
            "number_of_replicas": 1,
            "analysis": {
                "analyzer": {
                    "standard_lowercase": {
                        "tokenizer": "standard",
                        "filter": ["lowercase"]
                    }
                }
            }
        },
        "mappings": {
            "properties": {
                "full_name": {"type": "text", "analyzer": "standard_lowercase"},
                "email": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "title": {"type": "text", "analyzer": "standard_lowercase"},
                "company_name": {"type": "text", "analyzer": "standard_lowercase", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "organization_name": {"type": "text", "analyzer": "standard_lowercase", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "company_domain": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "organization_domain": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "organization_id": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "company_city": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "company_state": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "company_country": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "company_postal_code": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "postal_code": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "industry": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "website": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "company_website": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "linkedin_url": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "company_linkedin_url": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "email_status": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "employee_count": {"type": "integer"},
                "employee_range": {"type": "keyword"},
                "revenue": {"type": "double"},
                "revenue_range": {"type": "keyword"},
                "technologies": {"type": "keyword"},
                "keywords": {"type": "text", "analyzer": "standard_lowercase"},
                "person_gender": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "seniority": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "job_functions": {
                    "type": "nested",
                    "properties": {"name": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}}}
                },
                "founded_year": {"type": "integer"},
                "organization_founded_year": {"type": "integer"},
                "company_address": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "company_phone": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "mobile_phone": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "facebook_url": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}},
                "twitter_url": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}}
            },
            "dynamic_templates": [
                {
                    "strings_as_keywords": {
                        "match_mapping_type": "string",
                        "mapping": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 256}}}
                    }
                }
            ]
        }
    }

def create_index(es_client) -> None:
    """Create the target index with the mapping if it does not exist."""
    if es_client.indices.exists(index=ES_INDEX):
        logger.info(f"[ES] Index '{ES_INDEX}' already exists")
        return
    logger.info(f"[ES] Creating index '{ES_INDEX}' with mapping...")
    es_client.indices.create(index=ES_INDEX, body=get_es_mapping())
    logger.info(f"[ES] Index '{ES_INDEX}' created")

def delete_index(es_client) -> None:
    """Delete the target index, ignoring errors if it does not exist."""
    try:
        es_client.indices.delete(index=ES_INDEX)
        logger.info(f"[ES] Deleted index '{ES_INDEX}'")
    except Exception as e:
        logger.warning(f"[ES] Could not delete index '{ES_INDEX}': {e}")

def get_es_doc_count(es_client) -> int:
    try:
        resp = es_client.count(index=ES_INDEX)
        return resp.get("count", 0)
    except Exception:
        return 0

def log_progress(indexed: int, total: int, errors: int, start_ts: float) -> None:
    elapsed = max(time.time() - start_ts, 1)
    rate = indexed / elapsed
    pct = (indexed / total * 100) if total else 0
    remaining = (total - indexed) / rate if rate else 0
    eta_min = remaining / 60
    mem = format_bytes(os.getpid())  # placeholder; real memory usage requires psutil
    logger.info(
        f"[{datetime.now().strftime('%H:%M:%S')}] {indexed}/{total} ({pct:.2f}%) "
        f"{rate:.0f} docs/s ETA {eta_min:.1f}min err:{errors}"
    )

# ---------------------------------------------------------------------------
# Main execution
# ---------------------------------------------------------------------------
def main() -> None:
    parser = argparse.ArgumentParser(description="MongoDB → Elasticsearch indexing script (Python)")
    parser.add_argument("--reset", action="store_true", help="Delete the ES index before indexing")
    parser.add_argument(
        "--batch-size",
        type=int,
        default=BATCH_SIZE_DEFAULT,
        help=f"Number of documents per bulk request (default {BATCH_SIZE_DEFAULT})",
    )
    args = parser.parse_args()

    # -------------------------------------------------------------------
    # MongoDB connection
    # -------------------------------------------------------------------
    try:
        from pymongo import MongoClient
    except ImportError:
        logger.error("pymongo is required. Install with `pip install pymongo`.")
        sys.exit(1)

    mongo_client = MongoClient(MONGO_URI)
    db = mongo_client.get_default_database()
    coll = db["contacts_v5"]
    total_docs = coll.estimated_document_count()
    logger.info(f"[Mongo] Collection '{db.name}.contacts_v5' → {total_docs:,} documents")

    # -------------------------------------------------------------------
    # Elasticsearch connection
    # -------------------------------------------------------------------
    try:
        from elasticsearch import Elasticsearch, helpers
    except ImportError:
        logger.error("elasticsearch Python client is required. Install with `pip install elasticsearch`.")
        sys.exit(1)

    es_client = Elasticsearch(
        [ES_NODE],
        basic_auth=(ES_USERNAME, ES_PASSWORD),
        verify_certs=False,
    )

    if args.reset:
        delete_index(es_client)
    create_index(es_client)

    es_start_count = get_es_doc_count(es_client)
    logger.info(f"[ES] '{ES_INDEX}' already contains {es_start_count:,} docs before indexing")

    # -------------------------------------------------------------------
    # Resume logic – skip already indexed docs if any
    # -------------------------------------------------------------------
    if es_start_count > 0:
        logger.info(f"[Resume] Skipping first {es_start_count:,} already indexed documents")
        cursor = coll.find().skip(es_start_count).batch_size(args.batch_size)
    else:
        cursor = coll.find().batch_size(args.batch_size)

    indexed = 0
    errors = 0
    start_ts = time.time()

    def generate_actions():
        nonlocal indexed, errors
        for doc in cursor:
            es_doc = build_es_document(doc)
            action = {
                "_index": ES_INDEX,
                "_id": str(doc["_id"]),
                "_source": es_doc,
            }
            indexed += 1
            if indexed % args.batch_size == 0:
                # Yield a batch worth of actions to the bulk helper.
                yield action
                log_progress(indexed, total_docs, errors, start_ts)
            else:
                yield action
        # When cursor exhausts, the bulk helper will flush remaining actions.

    # -------------------------------------------------------------------
    # Bulk indexing
    # -------------------------------------------------------------------
    logger.info("[ES] Starting bulk indexing...")
    try:
        # helpers.bulk handles chunking internally; we feed it a generator.
        success, failed = helpers.bulk(es_client, generate_actions(), chunk_size=args.batch_size, raise_on_error=False, request_timeout=120)
        errors += len(failed)
    except Exception as exc:
        logger.error(f"Bulk indexing failed: {exc}")
        sys.exit(1)

    log_progress(indexed, total_docs, errors, start_ts)
    logger.info(f"[Done] Indexed {indexed:,} documents (errors: {errors})")

if __name__ == "__main__":
    main()
