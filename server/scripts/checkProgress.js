const mongoose = require("mongoose");
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

async function check() {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });
  const db = mongoose.connection.db;

  // Check for in-progress index builds via $currentOp
  const result = await db.admin().command({
    aggregate: 1,
    pipeline: [{ $currentOp: { allUsers: true } }],
    cursor: {},
  });
  const ops = result.cursor.firstBatch;
  const builds = ops.filter(
    (o) => o.command?.createIndexes || (o.msg && o.msg.includes("Index Build"))
  );

  if (builds.length) {
    console.log("Index builds in progress:");
    for (const b of builds) {
      const cmd = b.command || {};
      if (cmd.createIndexes) {
        const indexes = cmd.indexes || [];
        console.log(
          "  Collection:",
          cmd.createIndexes,
          "Indexes:",
          indexes.map((i) => i.name || JSON.stringify(i.key)).join(", ")
        );
        if (b.totalKeys && b.keysDone !== undefined) {
          console.log(
            "  Keys:",
            b.keysDone + "/" + b.totalKeys,
            "(" + ((b.keysDone / b.totalKeys) * 100).toFixed(1) + "%)"
          );
        }
      } else if (b.msg) {
        console.log("  Message:", b.msg);
        if (b.totalKeys && b.keysDone !== undefined) {
          console.log(
            "  Keys:",
            b.keysDone + "/" + b.totalKeys,
            "(" + ((b.keysDone / b.totalKeys) * 100).toFixed(1) + "%)"
          );
        }
      }
    }
  } else {
    console.log("No index builds in progress");
  }

  await mongoose.disconnect();
}

check().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
