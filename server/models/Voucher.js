// Voucher model – stores generated voucher codes and related request payload
const mongoose = require("mongoose");

const voucherSchema = new mongoose.Schema(
  {
    voucherCode: { type: String, required: true, unique: true }, // e.g., PROSPCT-AB12CD34
    invoiceNumber: { type: String, required: true, unique: true }, // idempotency key from payment
    payload: { type: mongoose.Schema.Types.Mixed }, // raw request payload for audit/debug
    expiresAt: { type: Date, default: null }, // optional expiry date
  },
  { timestamps: true }
);

module.exports = mongoose.model("Voucher", voucherSchema);

