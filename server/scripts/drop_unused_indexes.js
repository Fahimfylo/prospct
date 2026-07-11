require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");

const DRY_RUN = process.argv.includes("--dry-run");

// ── All 21 unused indexes to drop ───────────────────────────────────────
const DROPS = [
  // ── accounts (4 indexes — legacy, zero queries) ───────────────────────
  { coll: "accounts", index: "email_1_role_1",           reason: "No query filters on email+role together" },
  { coll: "accounts", index: "role_1",                    reason: "No query filters by role on accounts" },
  { coll: "accounts", index: "createdAt_-1",              reason: "No query sorts/filters by createdAt on accounts" },
  { coll: "accounts", index: "createdAt_1",               reason: "Duplicate direction of createdAt, also unused" },

  // ── members (3 indexes — legacy, migrated to users) ───────────────────
  { coll: "members",  index: "team_1",                    reason: "Legacy collection, migrated to users" },
  { coll: "members",  index: "owner_1",                   reason: "Legacy collection, migrated to users" },
  { coll: "members",  index: "team_1_email_1",            reason: "Legacy collection, migrated to users" },

  // ── contacts_imported (7 indexes — staging, zero find queries) ─────────
  { coll: "contacts_imported", index: "importBatchId_1",               reason: "Only insertMany/updateMany, zero find queries" },
  { coll: "contacts_imported", index: "adminId_1",                      reason: "Zero queries on this collection" },
  { coll: "contacts_imported", index: "email_1",                        reason: "Zero queries on this collection" },
  { coll: "contacts_imported", index: "status_1",                       reason: "Zero queries on this collection" },
  { coll: "contacts_imported", index: "processedToContactsV5_1",        reason: "Zero queries on this collection" },
  { coll: "contacts_imported", index: "importBatchId_1_status_1",       reason: "Zero queries on this collection" },
  { coll: "contacts_imported", index: "createdAt_-1",                   reason: "Zero queries on this collection" },

  // ── import_batches (4 indexes — staging, zero queries) ─────────────────
  { coll: "import_batches", index: "adminId_1",              reason: "Only create()/save(), zero queries" },
  { coll: "import_batches", index: "status_1",               reason: "Zero queries on this collection" },
  { coll: "import_batches", index: "createdAt_-1",           reason: "Zero queries on this collection" },
  { coll: "import_batches", index: "adminId_1_createdAt_-1", reason: "Zero queries on this collection" },

  // ── users (2 indexes — never used as query filters) ────────────────────
  { coll: "users", index: "teamId_1",     reason: "Never used as query filter, only read via findById().select()" },
  { coll: "users", index: "invitedBy_1",  reason: "Never used as query filter anywhere" },

  // ── savedcontacts (1 standalone index — prefix of compound) ────────────
  { coll: "savedcontacts", index: "contactId_1", reason: "Standalone contactId never queried alone" },
];

async function main() {
  console.log(`\n${DRY_RUN ? "[DRY RUN] No changes will be made" : "[LIVE RUN] Indexes WILL be dropped"}`);
  console.log(`Target: ${process.env.MONGODB_URI}\n`);

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });
  console.log("[MONGO] Connected\n");

  const db = mongoose.connection.db;
  let dropped = 0;
  let skipped = 0;
  let errors = 0;

  for (const { coll, index, reason } of DROPS) {
    try {
      const exists = await db.collection(coll).indexExists(index);
      if (!exists) {
        console.log(`  SKIP  ${coll}.${index} — does not exist`);
        skipped++;
        continue;
      }

      if (DRY_RUN) {
        console.log(`  DROP  ${coll}.${index} — ${reason}`);
        dropped++;
      } else {
        await db.collection(coll).dropIndex(index);
        console.log(`  DROPPED  ${coll}.${index} — ${reason}`);
        dropped++;
      }
    } catch (err) {
      console.error(`  ERROR  ${coll}.${index} — ${err.message}`);
      errors++;
    }
  }

  console.log(`\n── Summary ──────────────────────────────────────`);
  console.log(`  Dropped:  ${dropped}`);
  console.log(`  Skipped:  ${skipped} (already absent)`);
  console.log(`  Errors:   ${errors}`);
  console.log(`\n`);

  await mongoose.disconnect();
  process.exit(errors > 0 ? 1 : 0);
}

main().catch(err => {
  console.error("Fatal:", err.message);
  process.exit(1);
});
