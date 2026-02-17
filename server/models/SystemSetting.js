// models/SystemSetting.js
const mongoose = require("mongoose");

const SystemSettingSchema = new mongoose.Schema(
  {
    googleClientId: { type: String, default: "" },
    googleClientSecret: { type: String, default: "" },
    stripeSecretKey: { type: String, default: "" },
    stripePublishableKey: { type: String, default: "" },
    maintenanceMode: { type: Boolean, default: false },
    coinPaymentsPublicKey: { type: String, default: "" },
    coinPaymentsPrivateKey: { type: String, default: "" },
    telegramBotUsername: { type: String, default: "" },
    telegramBotToken: { type: String, default: "" },
    linkedinClientId: { type: String, default: "" },
    linkedinClientSecret: { type: String, default: "" },
    debounceApi: { type: String, default: "" },
    payProGlobalEncryptionKey: { type: String, default: "" },
    payProGlobalIV: { type: String, default: "" },
    heleketMerchantId: { type: String, default: "" },
    heleketPaymentApiUrl: { type: String, default: "" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("SystemSetting", SystemSettingSchema);
