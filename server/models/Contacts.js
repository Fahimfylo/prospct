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
); // <-- add this

module.exports = mongoose.model("Contacts_v5", contactsV5Schema);
