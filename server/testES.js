const esClient = require("./elasticsearch");

async function test() {
  try {
    const info = await esClient.info();
  } catch (err) {
    console.error("❌ Elasticsearch connection failed:", err);
  }
}

test();
