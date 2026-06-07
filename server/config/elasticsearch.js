// const { Client } = require("@elastic/elasticsearch");

// const esClient = new Client({
//   node: "http://109.199.103.178:9200",
//   enableMetaHeader: false,
//   compression: "gzip",
//   sniffOnStart: false,
//   sniffOnConnectionFault: false,
//   maxRetries: 5,
//   requestTimeout: 120000,
// });

// module.exports = esClient;

const { Client } = require("@elastic/elasticsearch");

const esClient = new Client({
  node: "http://109.199.103.178:9200",
  auth: {
    username: "elastic",
    password: "yvUyjmlS3EkEF9MMoh4L",
  },
  tls: {
    rejectUnauthorized: false, // MUST be false for self-signed VPS certs
  },
  // CRITICAL: Disable sniffing. It causes a 10s timeout on single-node VPS.
  sniffOnStart: false,
  sniffOnConnectionFault: false,
  maxRetries: 5,
  requestTimeout: 60000, // 60 seconds
});

module.exports = esClient;
