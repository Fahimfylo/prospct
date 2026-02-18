const mongoose = require("mongoose");

const filterMetadataSchema = new mongoose.Schema({
  filterType: {
    type: String,
    required: true,
    enum: ["jobTitle", "country", "industry", "senority"], // Added seniority as it might be useful
    index: true
  },
  value: {
    type: String,
    required: true
  },
  count: {
    type: Number,
    required: true,
    default: 0
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true 
});

// Compound index for fast lookups
filterMetadataSchema.index({ filterType: 1, value: 1 }, { unique: true });
// Index for sorting by count (descending)
filterMetadataSchema.index({ filterType: 1, count: -1 });

module.exports = mongoose.model("FilterMetadata", filterMetadataSchema);
