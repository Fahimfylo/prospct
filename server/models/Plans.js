// models/Plan.js
const mongoose = require("mongoose");

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },

    description: {
      type: String,
      required: false,
      trim: true,
      default: "",
    },

    pricing: {
      monthly: {
        price: {
          type: Number,
          min: [0, "Price cannot be negative"],
          required: true,
        },
        discount: {
          type: Number,
          min: 0,
          max: 100,
          default: 0,
        },
        finalPrice: {
          type: Number,
          min: [0, "Final price cannot be negative"],
          default: 0,
        },
      },
      yearly: {
        price: {
          type: Number,
          min: [0, "Price cannot be negative"],
          required: true,
        },
        discount: {
          type: Number,
          min: 0,
          max: 100,
          default: 0,
        },
        finalPrice: {
          type: Number,
          min: [0, "Final price cannot be negative"],
          default: 0,
        },
      },
    },

    // 🔥 FEATURE SECTION UPDATED
    features: {
      // numeric limits
      emailCredits: { max: { type: Number, default: 0 } },
      phoneCredits: { max: { type: Number, default: 0 } },
      verificationCredits: { max: { type: Number, default: 0 } },
      exportCredits: { max: { type: Number, default: 0 } },

      // toggles
      apiAccess: { type: Boolean, default: false },
      prioritySupport: { type: Boolean, default: false },

      // NEW: dynamic custom features
      customFeatures: [
        {
          type: String,
          trim: true,
        },
      ],
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },

    recommended: { type: Boolean, default: false },

    type: {
      type: String,
      enum: ["official", "custom", "free"],
      default: "official",
    },

    duration: {
      type: String,
      enum: ["monthly", "yearly", "lifetime"],
      default: "yearly",
    },

    assigned: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true },
);

const Plan = mongoose.model("Plan", planSchema);

module.exports = Plan;
