const esClient = require("./elasticsearch");

async function test() {
  try {
    const info = await esClient.info();
    console.log("✅ Elasticsearch is connected!");
    console.log(info);
  } catch (err) {
    console.error("❌ Elasticsearch connection failed:", err);
  }
}

test();
