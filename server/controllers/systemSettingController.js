const SystemSetting = require("../models/SystemSetting");
const { refreshSettingsCache } = require("../utils/systemSettings");

// GET settings
// GET settings
exports.getSettings = async (req, res) => {
  try {
    let settings = await SystemSetting.findOne({}); // get the only document
    if (!settings) {
      // create a default settings document if it doesn't exist
      console.log("[getSettings] Creating new settings document");
      settings = new SystemSetting({
        paymentCardOrder: [
          "Credit/Debit Card (alternative)",
          "Perfect Money",
          "Pay Pro Global",
          "Heleket",
          "Fast Spring"
        ],
      });
      await settings.save();
    }

    // ensure paymentCardOrder is always set
    if (!settings.paymentCardOrder || !Array.isArray(settings.paymentCardOrder)) {
      console.log("[getSettings] Initializing default paymentCardOrder");
      settings.paymentCardOrder = [
        "Credit/Debit Card (alternative)",
        "Perfect Money",
        "Pay Pro Global",
        "Heleket",
        "Fast Spring"
      ];
      await settings.save();
    }

    console.log("[getSettings] Returning current paymentCardOrder:", settings.paymentCardOrder);
    // send the document as JSON
    res.json(settings);
  } catch (err) {
    console.error("[getSettings] Error:", err);
    res.status(500).json({ message: "Failed to fetch settings" });
  }
};

// GET public settings (no auth required)
exports.getPublicSettings = async (req, res) => {
  try {
    let settings = await SystemSetting.findOne({});
    if (!settings) {
      console.log("[getPublicSettings] No settings found, creating default");
      settings = new SystemSetting({
        paymentCardOrder: [
          "Credit/Debit Card (alternative)",
          "Perfect Money",
          "Pay Pro Global",
          "Heleket",
          "Fast Spring"
        ],
      });
      await settings.save();
    }

    // Only expose allowed public fields
    const publicFields = {
      loginHeroStat: settings.loginHeroStat || "200,00+",
      loginSwiperSlides: Array.isArray(settings.loginSwiperSlides)
        ? settings.loginSwiperSlides
        : [],
    };

    return res.json(publicFields);
  } catch (err) {
    console.error("[getPublicSettings] Error:", err);
    res.status(500).json({ message: "Failed to fetch public settings" });
  }
};

// GET layout order (public)
exports.getLayoutOrder = async (req, res) => {
  try {
    console.log("[getLayoutOrder] Fetching layout order...");
    let settings = await SystemSetting.findOne({});
    if (!settings) {
      console.log("[getLayoutOrder] No settings found, creating default");
      settings = new SystemSetting({
        paymentCardOrder: [
          "Credit/Debit Card (alternative)",
          "Perfect Money",
          "Pay Pro Global",
          "Heleket",
          "Fast Spring"
        ],
      });
      await settings.save();
    }

    // ensure paymentCardOrder is always set and non-empty
    if (!settings.paymentCardOrder || !Array.isArray(settings.paymentCardOrder) || settings.paymentCardOrder.length === 0) {
      console.log("[getLayoutOrder] paymentCardOrder missing or empty, setting defaults");
      settings.paymentCardOrder = [
        "Credit/Debit Card (alternative)",
        "Perfect Money",
        "Pay Pro Global",
        "Heleket",
        "Fast Spring"
      ];
      await settings.save();
    }

    console.log("[getLayoutOrder] Returning order:", settings.paymentCardOrder);
    return res.json({ paymentCardOrder: settings.paymentCardOrder });
  } catch (err) {
    console.error("[getLayoutOrder] Error:", err);
    res.status(500).json({ message: "Failed to fetch layout order" });
  }
};

// PUT update settings
exports.updateSettings = async (req, res) => {
  try {
    const updates = req.body; // { stripeSecretKey: "...", googleClientId: "...", paymentCardOrder: [...] }
    console.log("[updateSettings] Received updates:", updates);

    // Update the only document
    const settings = await SystemSetting.findOne({});
    if (!settings)
      return res.status(404).json({ message: "No settings found" });

    for (const key in updates) {
      console.log(`[updateSettings] Setting ${key} to:`, updates[key]);
      settings[key] = updates[key];
    }

    console.log("[updateSettings] Before save, paymentCardOrder:", settings.paymentCardOrder);
    await settings.save();
    console.log("[updateSettings] After save, paymentCardOrder:", settings.paymentCardOrder);
    await refreshSettingsCache();

    res.json({ message: "Settings updated successfully", settings });
  } catch (err) {
    console.error("[updateSettings] Error:", err);
    res.status(500).json({ message: "Failed to update settings" });
  }
};

// POST upload slide image
exports.uploadSlideImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No image file uploaded" });
    }

    // Construct full URL for the uploaded image (serving from /uploads)
    const url = `${req.protocol}://${req.get("host")}/uploads/images/${req.file.filename}`;

    res.json({ url });
  } catch (err) {
    console.error("[uploadSlideImage] Error:", err);
    res.status(500).json({ message: "Failed to upload slide image" });
  }
};
