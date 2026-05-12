const fastCsv = require("fast-csv");
const esClient = require("../config/elasticsearch");
const contacts_v5 = require("../models/Contacts");

// Strict column order for export
const EXPORT_ORDER = [
  "First Name",
  "Last Name",
  "Title",
  "Company Name",
  "Email",
  "Email Status",
  "Mobile Phone",
  "City",
  "State",
  "Country",
  "Person Linkedin Url",
  "Website",
  "Company Linkedin Url",
  "Facebook Url",
  "Twitter Url",
  "Company Address",
  "Company City",
  "Company State",
  "Company Country",
  "Company Phone",
  "Employees",
  "Industry",
  "Keywords",
  "Annual Revenue",
];

// Helper function to extract first name from full name
const extractFirstName = (fullName) => {
  if (!fullName || typeof fullName !== 'string') return "";
  const [firstName, ...rest] = fullName.trim().split(/\s+/);
  return firstName || "";
};

// Helper function to extract last name from full name
const extractLastName = (fullName) => {
  if (!fullName || typeof fullName !== 'string') return "";
  const [firstName, ...rest] = fullName.trim().split(/\s+/);
  return rest.join(" ") || "";
};

// Helper function to extract city from location
const extractCity = (location) => {
  if (!location) return "";
  if (typeof location === 'string') {
    const parts = location.split(",").map(p => p.trim());
    return parts[0] || "";
  }
  return location.city || location.person_location_city || "";
};

// Helper function to extract state from location
const extractState = (location) => {
  if (!location) return "";
  if (typeof location === 'string') {
    const parts = location.split(",").map(p => p.trim());
    return parts.length > 1 ? parts[1] : "";
  }
  return location.state || location.person_location_state || "";
};

// Helper function to extract country from location
const extractCountry = (location) => {
  if (!location) return "";
  if (typeof location === 'string') {
    const parts = location.split(",").map(p => p.trim());
    return parts.length > 2 ? parts[2] : (parts.length > 1 ? parts[1] : "");
  }
  return location.country || location.person_location_country || "";
};

const exportContactsToCsv = async ({ ids, exportOption, selectedColumns }, res) => {
  const requestId = `EXPORT-${Date.now()}`;
  const BATCH_SIZE = 2000;

  let clientGone = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientGone = true;
      console.warn(`⚡ [${requestId}] CLIENT DISCONNECTED — aborting export stream`);
    }
  });

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="prospct_export_${Date.now()}.csv"`,
  );
  res.setHeader("Transfer-Encoding", "chunked");

  const csvStream = fastCsv.format({ headers: true, writeBOM: true });
  csvStream.pipe(res);

  const writeRow = (row) =>
    new Promise((resolve) => {
      const ok = csvStream.write(row);
      if (ok) return resolve();
      csvStream.once("drain", resolve);
    });

  try {
    let esQuery = { match_all: {} };

    if (ids && Array.isArray(ids) && ids.length > 0) {
      esQuery = { terms: { _id: ids } };
    }

    if (exportOption === "verified") {
      esQuery = {
        bool: {
          must: [
            esQuery,
            { term: { "email_status": "Verified" } },
          ],
        },
      };
    }

    let response = await esClient.search({
      index: "contacts_search",
      size: BATCH_SIZE,
      query: esQuery,
      sort: [{ _doc: "asc" }],
      _source: true,
    });

    let hits = response.hits.hits;
    let totalStreamed = 0;
    let batchNum = 0;

    while (hits && hits.length > 0) {
      if (clientGone) {
        console.warn(`   [${requestId}] Aborting at batch #${batchNum} — client disconnected`);
        break;
      }

      batchNum++;
      const batchIds = hits.map((hit) => hit._id);
      const docs = await contacts_v5.find({ _id: { $in: batchIds } }).lean();
      const docsById = new Map(docs.map((d) => [d._id, d]));
      const hitSourcesById = new Map(
        hits.map((h) => [h._id, h._source || {}]),
      );

      for (const id of batchIds) {
        if (clientGone) break;
        const doc = docsById.get(id);
        const mongoSource = doc ? (doc._source || doc) : {};
        const hitSource = hitSourcesById.get(id) || {};
        const src = {
          ...hitSource,
          ...mongoSource,
        };

        // Debug log for social media fields
        console.log({
          linkedin: src.organization_linkedin_numerical_urls,
          facebook: src.organization_facebook_url,
          twitter: src.organization_twitter_url
        });

        const fullName = src.full_name || src.person_name || "";
        const locationString = [
          src.city || src.person_location_city,
          src.state || src.person_location_state,
          src.country || src.person_location_country
        ].filter(Boolean).join(", ") || "";

        // Helper to extract value from array or string
        const extractValue = (val) => {
          if (Array.isArray(val) && val.length > 0) {
            return val[0];
          }
          return val || "";
        };

        // Check if this is a company record (has organization_name but no person_name)
        const isCompany = (src.organization_name || src.company_name) && !src.person_name;
        
        const fullRowData = {
          // NEW STANDARDIZED FIELDS (no legacy Name/Location duplicates)
          "First Name": isCompany ? "" : (extractFirstName(fullName) || ""),
          "Last Name": isCompany ? "" : (extractLastName(fullName) || ""),
          "Title": isCompany ? "" : (src.title || src.person_title || src.job_title || ""),
          "Company Name": src.company_name || src.organization_name || src.company || "",
          "Email": isCompany ? "" : (src.email || src.person_email || ""),
          "Email Status": isCompany ? "" : (src.email_status || src.person_email_status || ""),
          "Mobile Phone": isCompany ? "" : (src.sanitized_phone || src.person_phone || src.mobile_phone || ""),
          "City": isCompany ? (src.organization_hq_location_city || "") : (src.city || src.person_location_city || ""),
          "State": isCompany ? (src.organization_hq_location_state || "") : (src.state || src.person_location_state || ""),
          "Country": isCompany ? (src.organization_hq_location_country || "") : (src.country || src.person_location_country || ""),
          "Person Linkedin Url": isCompany ? "" : (extractValue(src.linkedin_url || src.person_linkedin_url || src.person_linkedin) || ""),
          "Website": src.website || src.organization_website_url || src.domain || "",
          "Company Linkedin Url": extractValue(src.organization_linkedin_numerical_urls || src.company_linkedin || src.organization_linkedin_url) || "",
          "Facebook Url": extractValue(src.organization_facebook_url || src.facebook || src.person_facebook) || "",
          "Twitter Url": extractValue(src.organization_twitter_url || src.twitter || src.person_twitter) || "",
          "Company Address": [src.organization_hq_location_address, src.organization_hq_location_city, src.organization_hq_location_state, src.organization_hq_location_country, src.organization_hq_location_postal_code].filter(Boolean).join(", ") || src.company_address || src.organization_address || "",
          "Company City": src.organization_hq_location_city || src.company_city || src.organization_city || "",
          "Company State": src.organization_hq_location_state || src.company_state || src.organization_state || "",
          "Company Country": src.organization_hq_location_country || src.company_country || src.organization_country || "",
          "Company Phone": src.organization_phone || src.company_phone || "",
          "Employees": src.employee_count !== undefined ? String(src.employee_count) : (src.organization_num_current_employees ? String(src.organization_num_current_employees) : ""),
          "Industry": Array.isArray(src.industries || src.organization_industries)
            ? (src.industries || src.organization_industries).join(", ")
            : src.industry || src.organization_industries || "",
          "Keywords": src.keywords_str || src.organization_relevant_keywords_str || src.keywords || "",
          "Annual Revenue": src.revenue || src.annual_revenue || src.organization_revenue || src.organization_annual_revenue || "",
        };

        // Apply strict column order
        const orderedRowData = {};
        EXPORT_ORDER.forEach(field => {
          orderedRowData[field] = fullRowData[field] || "";
        });

        const rowData = selectedColumns && selectedColumns.length > 0
          ? Object.fromEntries(
              Object.entries(orderedRowData).filter(([key]) => selectedColumns.includes(key))
            )
          : orderedRowData;

        await writeRow(rowData);
      }

      totalStreamed += hits.length;

      if (clientGone) break;

      const lastHit = hits[hits.length - 1];
      
      response = await esClient.search({
        index: "contacts_search",
        size: BATCH_SIZE,
        query: esQuery,
        sort: [{ _doc: "asc" }],
        search_after: lastHit.sort,
        _source: true,
      });

      hits = response.hits.hits;
    }

  } catch (error) {
    console.error(`\n🔴 [${requestId}] EXPORT ERROR`);
    console.error(`   message : ${error.message}`);
    
    if (!res.headersSent) {
      res
        .status(500)
        .json({ error: "Export stream failed", message: error.message });
    }
  } finally {
    csvStream.end();
  }
};

module.exports = {
  exportContactsToCsv,
};
