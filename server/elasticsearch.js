// elasticsearch.js
const { Client } = require("@elastic/elasticsearch");

const esClient = new Client({
  node: "https://localhost:9200", // HTTPS because ES v8+ enables security by default
  auth: {
    username: "elastic",
    password: "-GjfPLunullhQILfTL8d", // your newly reset password
  },
  tls: {
    rejectUnauthorized: false, // only for local dev, allows self-signed certificate
  },
});

module.exports = esClient;
