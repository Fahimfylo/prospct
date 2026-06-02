/**
 * checkEsMapping.js
 * Run: node scripts/checkEsMapping.js
 * Shows the actual field types in your contacts_search index.
 */
const { Client } = require('@elastic/elasticsearch');

const esClient = new Client({
  node: 'https://75.119.131.143:9200',
  auth: { username: 'elastic', password: 'kxz97GRgvI6a55f5QjmZ' },
  tls: { rejectUnauthorized: false },
  sniffOnStart: false,
  sniffOnConnectionFault: false,
});

async function run() {
  try {
    // 1. Get field mappings
    const mapping = await esClient.indices.getMapping({ index: 'contacts_search' });
    const fields = mapping['contacts_search'].mappings.properties;
    for (const [field, def] of Object.entries(fields)) {
    }

    // 2. Sample a real document to see actual values
    const sample = await esClient.search({
      index: 'contacts_search',
      size: 1,
      query: { match_all: {} }
    });
    if (sample.hits.hits.length > 0) {
    }

    // 3. Test a term query on countries
    const termsTest = await esClient.search({
      index: 'contacts_search',
      size: 1,
      query: { terms: { countries: ['Sweden'] } },
      _source: ['countries']
    });

    // 4. Test a match query on countries
    const matchTest = await esClient.search({
      index: 'contacts_search',
      size: 1,
      query: { match: { countries: 'Sweden' } },
      _source: ['countries']
    });
    if (matchTest.hits.hits.length > 0) {
    }

    // 5. Test keyword sub-field if it exists
    try {
      const kwTest = await esClient.search({
        index: 'contacts_search',
        size: 1,
        query: { term: { 'countries.keyword': 'Sweden' } },
        _source: ['countries']
      });
    } catch (e) {
    }

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

run();
