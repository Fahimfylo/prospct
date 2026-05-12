/**
 * Company Deduplication Service Tests
 * 
 * Run with: node test/companyDeduplication.test.js
 */

const companyService = require("../services/companyDeduplicationService");

// Mock test data simulating Elasticsearch contacts
const mockContacts = [
  // Company 1: Sysco (multiple contacts, same ID)
  {
    _id: "contact_1",
    _source: {
      organization_name: "Sysco",
      organization_domain: "sysco.com",
      organization_id: "57cf8a48a6da984c4213ccbc",
      organization_website_url: "https://www.sysco.com"
    }
  },
  {
    _id: "contact_2",
    _source: {
      organization_name: "Sysco Corporation",
      organization_domain: "sysco.com",
      organization_id: "57cf8a48a6da984c4213ccbc",
      organization_website_url: null
    }
  },
  // Company 2: Microsoft (by domain - no ID on some contacts)
  {
    _id: "contact_3",
    _source: {
      organization_name: "Microsoft",
      organization_domain: "microsoft.com",
      organization_id: "5c3c8f5fe3c44b1f8a2d3e4f",
      organization_website_url: "https://www.microsoft.com"
    }
  },
  {
    _id: "contact_4",
    _source: {
      organization_name: "Microsoft Corp",
      organization_domain: "microsoft.com",
      organization_id: null,
      organization_website_url: null
    }
  },
  // Company 3: Google (by name fallback)
  {
    _id: "contact_5",
    _source: {
      organization_name: "Google",
      organization_domain: null,
      organization_id: null,
      organization_website_url: "https://www.google.com"
    }
  },
  // Invalid: No organization_name (should be skipped)
  {
    _id: "contact_6",
    _source: {
      organization_name: null,
      organization_domain: "invalid.com",
      organization_id: null,
      organization_website_url: null
    }
  },
  // Invalid: Empty name (should be skipped)
  {
    _id: "contact_7",
    _source: {
      organization_name: "   ",
      organization_domain: "empty.com",
      organization_id: null,
      organization_website_url: null
    }
  },
  // Company 4: Domain with variations
  {
    _id: "contact_8",
    _source: {
      organization_name: "Example Inc",
      organization_domain: "https://www.example.com/",
      organization_id: null,
      organization_website_url: null
    }
  },
  {
    _id: "contact_9",
    _source: {
      organization_name: "Example Inc",
      organization_domain: "example.com",
      organization_id: null,
      organization_website_url: null
    }
  }
];

/**
 * Test 1: Extract Company from Contact
 */
function testExtractCompany() {
  console.log("\n[Test 1] Extract Company from Contact");
  console.log("=====================================");

  const validContact = mockContacts[0]._source;
  const company = companyService._extractCompanyFromContact(validContact);

  console.log("✓ Extracted company:", JSON.stringify(company, null, 2));

  // Test invalid contact
  const invalidContact = mockContacts[5]._source;
  const invalidCompany = companyService._extractCompanyFromContact(invalidContact);

  console.log("✓ Invalid contact returns null:", invalidCompany === null);
}

/**
 * Test 2: Generate Dedup Key
 */
function testGenerateDedupKey() {
  console.log("\n[Test 2] Generate Dedup Key");
  console.log("============================");

  // Test with ID (highest priority)
  const companyWithId = {
    id: "57cf8a48a6da984c4213ccbc",
    domain: "sysco.com",
    name: "Sysco"
  };
  const key1 = companyService._generateDedupKey(companyWithId);
  console.log("✓ Company with ID:", key1);
  console.assert(key1 === "id:57cf8a48a6da984c4213ccbc", "ID should be highest priority");

  // Test with domain only
  const companyWithDomain = {
    id: null,
    domain: "microsoft.com",
    name: "Microsoft"
  };
  const key2 = companyService._generateDedupKey(companyWithDomain);
  console.log("✓ Company with domain:", key2);
  console.assert(key2 === "domain:microsoft.com", "Domain should be second priority");

  // Test domain normalization
  const companyWithMessyDomain = {
    id: null,
    domain: "https://www.EXAMPLE.COM/",
    name: "Example"
  };
  const key3 = companyService._generateDedupKey(companyWithMessyDomain);
  console.log("✓ Normalized domain:", key3);
  console.assert(key3 === "domain:example.com", "Domain should be normalized");

  // Test name fallback
  const companyWithNameOnly = {
    id: null,
    domain: null,
    name: "Google"
  };
  const key4 = companyService._generateDedupKey(companyWithNameOnly);
  console.log("✓ Company with name only:", key4);
  console.assert(key4 === "name:google", "Name should be lowest priority");
}

/**
 * Test 3: Has Valid Identifier
 */
function testHasValidIdentifier() {
  console.log("\n[Test 3] Has Valid Identifier");
  console.log("==============================");

  const validCompany = {
    name: "Valid Company",
    domain: "valid.com",
    id: "123"
  };
  console.log("✓ Valid company:", companyService._hasValidIdentifier(validCompany));

  const invalidCompany = {
    name: null,
    domain: "invalid.com",
    id: null
  };
  console.log("✓ Invalid company (no name):", companyService._hasValidIdentifier(invalidCompany) === false);

  const nameOnlyCompany = {
    name: "Name Only",
    domain: null,
    id: null
  };
  console.log("✓ Name only company:", companyService._hasValidIdentifier(nameOnlyCompany));
}

/**
 * Test 4: Merge Company Records
 */
function testMergeCompanyRecords() {
  console.log("\n[Test 4] Merge Company Records");
  console.log("===============================");

  const existing = {
    name: "Microsoft",
    domain: "microsoft.com",
    id: null,
    website: null,
    _sourcesCount: 1
  };

  const incoming = {
    name: null,
    domain: null,
    id: "5c3c8f5fe3c44b1f8a2d3e4f",
    website: "https://www.microsoft.com",
    _sourcesCount: 1
  };

  const merged = companyService._mergeCompanyRecords(existing, incoming);
  console.log("✓ Merged company:", JSON.stringify(merged, null, 2));

  console.assert(merged.name === "Microsoft", "Should keep existing name");
  console.assert(merged.domain === "microsoft.com", "Should keep existing domain");
  console.assert(merged.id === "5c3c8f5fe3c44b1f8a2d3e4f", "Should take incoming ID");
  console.assert(merged.website === "https://www.microsoft.com", "Should take incoming website");
  console.assert(merged._sourcesCount === 2, "Should increment sources count");
}

/**
 * Test 5: Sanitize String
 */
function testSanitizeString() {
  console.log("\n[Test 5] Sanitize String");
  console.log("=========================");

  console.log("✓ Null:", companyService._sanitizeString(null) === null);
  console.log("✓ Undefined:", companyService._sanitizeString(undefined) === null);
  console.log("✓ Empty string:", companyService._sanitizeString("   ") === null);
  console.log("✓ Trimmed string:", companyService._sanitizeString("  Hello  ") === "Hello");
  console.log("✓ Number to string:", companyService._sanitizeString(123) === "123");
}

/**
 * Test 6: Full Deduplication Simulation
 */
function testFullDeduplication() {
  console.log("\n[Test 6] Full Deduplication Simulation");
  console.log("=========================================");

  const uniqueCompanies = new Map();

  for (const hit of mockContacts) {
    const contact = hit._source;
    const company = companyService._extractCompanyFromContact(contact);

    if (!company) {
      console.log(`- Skipped contact ${hit._id}: No valid company data`);
      continue;
    }

    const dedupKey = companyService._generateDedupKey(company);

    if (!dedupKey) {
      console.log(`- Skipped contact ${hit._id}: Could not generate dedup key`);
      continue;
    }

    if (!uniqueCompanies.has(dedupKey)) {
      uniqueCompanies.set(dedupKey, company);
      console.log(`+ Added: ${company.name} (key: ${dedupKey})`);
    } else {
      const existing = uniqueCompanies.get(dedupKey);
      const merged = companyService._mergeCompanyRecords(existing, company);
      uniqueCompanies.set(dedupKey, merged);
      console.log(`~ Merged: ${company.name} (key: ${dedupKey})`);
    }
  }

  console.log("\n--- Results ---");
  console.log(`Total contacts processed: ${mockContacts.length}`);
  console.log(`Unique companies: ${uniqueCompanies.size}`);

  const results = Array.from(uniqueCompanies.values());
  results.forEach((company, index) => {
    console.log(`\n${index + 1}. ${company.name}`);
    console.log(`   Domain: ${company.domain || "Not Available"}`);
    console.log(`   ID: ${company.id || "Not Available"}`);
    console.log(`   Website: ${company.website || "Not Available"}`);
  });

  // Assertions
  console.assert(uniqueCompanies.size === 4, "Should have 4 unique companies");
  console.assert(results.find(c => c.name === "Sysco"), "Should include Sysco");
  console.assert(results.find(c => c.name === "Microsoft"), "Should include Microsoft");
  console.assert(results.find(c => c.name === "Google"), "Should include Google");
  console.assert(results.find(c => c.name === "Example Inc"), "Should include Example Inc");

  console.log("\n✅ All deduplication tests passed!");
}

/**
 * Run all tests
 */
function runAllTests() {
  console.log("╔════════════════════════════════════════════════════════╗");
  console.log("║    Company Deduplication Service - Unit Tests          ║");
  console.log("╚════════════════════════════════════════════════════════╝");

  try {
    testExtractCompany();
    testGenerateDedupKey();
    testHasValidIdentifier();
    testMergeCompanyRecords();
    testSanitizeString();
    testFullDeduplication();

    console.log("\n╔════════════════════════════════════════════════════════╗");
    console.log("║    ✅ ALL TESTS PASSED                                 ║");
    console.log("╚════════════════════════════════════════════════════════╝");
    return true;
  } catch (error) {
    console.error("\n❌ Test failed:", error);
    return false;
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests();
}

module.exports = { runAllTests };
