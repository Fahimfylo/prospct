const { Client } = require("@elastic/elasticsearch");

const esClient = new Client({
  node: "http://109.199.103.178:9200",
  
  // REMOVE the manual headers block entirely
  // ADD this native flag to strip modern wrapper headers
  enableMetaHeader: false, 

  // Keep sniffing configurations disabled
  sniffOnStart: false,
  sniffOnConnectionFault: false,
  maxRetries: 5,
  requestTimeout: 60000, 
});

module.exports = esClient;