const { Client } = require("@elastic/elasticsearch");

const esClient = new Client({
  node: "http://109.199.103.178:9200",
  enableMetaHeader: false,
  compression: "gzip",
  sniffOnStart: false,
  sniffOnConnectionFault: false,
  maxRetries: 5,
  requestTimeout: 120000,
});

module.exports = esClient;