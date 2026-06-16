const mongoose = require("mongoose");

const contactsV5Schema = new mongoose.Schema(
  {
    _id: String,
    _index: String,
    _type: String,
    _score: Number,
    _source: mongoose.Schema.Types.Mixed,
  },
  { collection: "contacts_v5" },
);

// ── Focused indexes for the most common filter paths ──────────────────────
// Each index adds write overhead + disk space on 61M docs (~2-5GB each).
// Only index fields that are used as primary filters (keyword, range, prefix).
// Fields queried via substring regex (keywords) cannot use indexes anyway.
contactsV5Schema.index({ "_source.companyCountry": 1 }, { background: true });  // country filter
contactsV5Schema.index({ "_source.companyCity": 1 }, { background: true });     // city filter
contactsV5Schema.index({ "_source.companyName": 1 }, { background: true });     // company name filter
contactsV5Schema.index({ "_source.industry": 1 }, { background: true });        // industry filter (now $in)
contactsV5Schema.index({ "_source.employeeCount": 1 }, { background: true });   // employee range filter
contactsV5Schema.index({ "_source.emailStatus": 1 }, { background: true });     // email status filter
contactsV5Schema.index({ "_source.email": 1 }, { background: true });           // email filter
contactsV5Schema.index({ "_source.firstName": 1 }, { background: true });       // person name prefix search
contactsV5Schema.index({ "_source.lastName": 1 }, { background: true });        // person name prefix search
// Compound index covers city + state + country + postal queries together
contactsV5Schema.index(
  { "_source.companyCity": 1, "_source.companyState": 1, "_source.companyCountry": 1 },
  { background: true },
);
// ZIP / Postal Code — prefix regex searches in zip_search filter
contactsV5Schema.index({ "_source.companyPostalCode": 1 }, { background: true });
contactsV5Schema.index({ "_source.postalCode": 1 }, { background: true });
// Website fallback for domain_match (organizationDomain filter)
contactsV5Schema.index({ "_source.website": 1 }, { background: true });
// Keywords filter (currently substring regex, but index helps if switched to prefix)
contactsV5Schema.index({ "_source.keywords": 1 }, { background: true });

module.exports = mongoose.model("Contacts_v5", contactsV5Schema);
