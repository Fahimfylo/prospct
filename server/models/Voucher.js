const mongoose = require("mongoose");

const voucherSchema = new mongoose.Schema(
  {
    voucherCode: { type: String, required: true, unique: true },
    invoiceNumber: { type: String, required: true, unique: true },
    payload: { type: mongoose.Schema.Types.Mixed },
    expiresAt: { type: Date, default: null },
    redeemedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    redeemedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Voucher", voucherSchema);

