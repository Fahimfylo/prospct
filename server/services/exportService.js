const fastCsv = require("fast-csv");
const esClient = require("../config/elasticsearch");
const contacts_v5 = require("../models/Contacts");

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

        const fullRowData = {
          "Name": src.full_name || src.person_name || "N/A",
          "Company": src.company_name || src.organization_name || "N/A",
          "Email": src.email || src.person_email || "N/A",
          "Phone": src.sanitized_phone || src.person_phone || "N/A",
          "Location": [
            src.city || src.person_location_city,
            src.state || src.person_location_state,
            src.country || src.person_location_country
          ].filter(Boolean).join(", ") || "N/A",
          "Employees": src.employee_count !== undefined ? src.employee_count : (src.organization_num_current_employees || "N/A"),
          "Industry": Array.isArray(src.industries || src.organization_industries)
            ? (src.industries || src.organization_industries).join(", ")
            : src.industry ||
              src.organization_industries ||
              "N/A",
          "Keywords": src.keywords_str || src.organization_relevant_keywords_str || "N/A",
        };

        const rowData = selectedColumns && selectedColumns.length > 0
          ? Object.fromEntries(
              Object.entries(fullRowData).filter(([key]) => selectedColumns.includes(key))
            )
          : fullRowData;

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
