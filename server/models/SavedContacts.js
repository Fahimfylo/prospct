const mongoose = require("mongoose");

const savedContactSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    contactId: {
      type: String,
      required: true,
      ref: "Contacts_v5",
    },
    listIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "List",
      },
    ],
  },
  { timestamps: true }
);

const SavedContacts = mongoose.model("SavedContacts", savedContactSchema);

module.exports = SavedContacts;
