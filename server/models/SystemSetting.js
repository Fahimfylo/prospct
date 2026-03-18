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

    // SMTP (email delivery) settings
    smtpHost: { type: String, default: process.env.SMTP_HOST || "" },
    smtpPort: { type: Number, default: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587 },
    smtpSecure: { type: Boolean, default: process.env.SMTP_SECURE === "true" },
    smtpUser: { type: String, default: process.env.SMTP_USER || "" },
    smtpPass: { type: String, default: process.env.SMTP_PASS || "" },
    smtpFrom: {
      type: String,
      default:
        process.env.SMTP_FROM ||
        (process.env.SMTP_USER ? `"Prospct" <${process.env.SMTP_USER}>` : ""),
    },

    // Custom UI text values (editable via admin panel)
    loginHeroStat: { type: String, default: "200,00+" },
    loginSwiperSlides: {
      type: [
        {
          quote: { type: String, default: "" },
          name: { type: String, default: "" },
          title: { type: String, default: "" },
          image: { type: String, default: "" },
        },
      ],
      default: [],
    },

    // array of payment method titles in preferred order for checkout
    paymentCardOrder: { type: [String], default: [] },
  },
  { timestamps: true },
);

module.exports = mongoose.model("SystemSetting", SystemSettingSchema);
