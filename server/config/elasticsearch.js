const { Client } = require("@elastic/elasticsearch");

const esClient = new Client({
  // 1. UPDATED: Changed protocol to HTTPS and target port to 9100 to route through your active SSH tunnel
  node: "https://127.0.0.1:9100",

  // 2. UPDATED: Swapped credentials to use your dedicated migration user profile
  auth: {
    username: "migration_user",
    password: "Prospct@61M", // Using your saved script migration password
  },

  tls: {
    rejectUnauthorized: false, // MUST be false for self-signed VPS certs
  },

  // Keep these active so the script stays locked to your secure port forward loop
  sniffOnStart: false,
  sniffOnConnectionFault: false,
  maxRetries: 5,
  requestTimeout: 60000, // 60 seconds
});

module.exports = esClient;
