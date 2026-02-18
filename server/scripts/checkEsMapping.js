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
    console.log('\n📋 FIELD MAPPINGS for contacts_search:\n');
    const mapping = await esClient.indices.getMapping({ index: 'contacts_search' });
    const fields = mapping['contacts_search'].mappings.properties;
    for (const [field, def] of Object.entries(fields)) {
      console.log(`  ${field}: type="${def.type || 'object'}"${def.fields?.keyword ? ' [has .keyword sub-field]' : ''}`);
    }

    // 2. Sample a real document to see actual values
    console.log('\n📄 SAMPLE DOCUMENT from contacts_search:\n');
    const sample = await esClient.search({
      index: 'contacts_search',
      size: 1,
      query: { match_all: {} }
    });
    if (sample.hits.hits.length > 0) {
      console.log(JSON.stringify(sample.hits.hits[0]._source, null, 2));
    }

    // 3. Test a term query on countries
    console.log('\n🔍 TEST: terms query on "countries" = "Sweden"');
    const termsTest = await esClient.search({
      index: 'contacts_search',
      size: 1,
      query: { terms: { countries: ['Sweden'] } },
      _source: ['countries']
    });
    console.log('  terms result:', termsTest.hits.total.value, 'hits');

    // 4. Test a match query on countries
    console.log('\n🔍 TEST: match query on "countries" = "Sweden"');
    const matchTest = await esClient.search({
      index: 'contacts_search',
      size: 1,
      query: { match: { countries: 'Sweden' } },
      _source: ['countries']
    });
    console.log('  match result:', matchTest.hits.total.value, 'hits');
    if (matchTest.hits.hits.length > 0) {
      console.log('  Sample value:', matchTest.hits.hits[0]._source?.countries);
    }

    // 5. Test keyword sub-field if it exists
    console.log('\n🔍 TEST: term query on "countries.keyword" = "Sweden"');
    try {
      const kwTest = await esClient.search({
        index: 'contacts_search',
        size: 1,
        query: { term: { 'countries.keyword': 'Sweden' } },
        _source: ['countries']
      });
      console.log('  countries.keyword result:', kwTest.hits.total.value, 'hits');
    } catch (e) {
      console.log('  countries.keyword does NOT exist (no keyword sub-field)');
    }

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

run();
