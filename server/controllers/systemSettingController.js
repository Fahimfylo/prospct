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
        paymentMethods: [
          {
            title: "Credit/Debit Card (alternative)",
            src: "/images/payment-method/Visa-Mastercard.webp",
          },
          {
            title: "Perfect Money",
            src: "/images/payment-method/perfect-money.png",
          },
          {
            title: "Pay Pro Global",
            src: "/images/payment-method/payproglobal.jfif",
          },
          {
            title: "Heleket",
            src: "/images/payment-method/heleket.png",
          },
          {
            title: "Fast Spring",
            src: "/images/payment-method/fast-spring.png",
          },
        ],
      });
      await settings.save();
    }

    // ensure paymentMethods is always set
    if (!settings.paymentMethods || !Array.isArray(settings.paymentMethods)) {
      console.log("[getSettings] Initializing default paymentMethods");
      settings.paymentMethods = [
        {
          title: "Credit/Debit Card (alternative)",
          src: "/images/payment-method/Visa-Mastercard.webp",
        },
        {
          title: "Perfect Money",
          src: "/images/payment-method/perfect-money.png",
        },
        {
          title: "Pay Pro Global",
          src: "/images/payment-method/payproglobal.jfif",
        },
        {
          title: "Heleket",
          src: "/images/payment-method/heleket.png",
        },
        {
          title: "Fast Spring",
          src: "/images/payment-method/fast-spring.png",
        },
      ];
      await settings.save();
    }

    console.log("[getSettings] Returning paymentMethods:", settings.paymentMethods);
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
        paymentMethods: [
          {
            title: "Credit/Debit Card (alternative)",
            src: "/images/payment-method/Visa-Mastercard.webp",
          },
          {
            title: "Perfect Money",
            src: "/images/payment-method/perfect-money.png",
          },
          {
            title: "Pay Pro Global",
            src: "/images/payment-method/payproglobal.jfif",
          },
          {
            title: "Heleket",
            src: "/images/payment-method/heleket.png",
          },
          {
            title: "Fast Spring",
            src: "/images/payment-method/fast-spring.png",
          },
        ],
      });
      await settings.save();
    }

    // ensure paymentMethods is always set and non-empty
    if (!settings.paymentMethods || !Array.isArray(settings.paymentMethods) || settings.paymentMethods.length === 0) {
      console.log("[getLayoutOrder] paymentMethods missing or empty, setting defaults");
      settings.paymentMethods = [
        {
          title: "Credit/Debit Card (alternative)",
          src: "/images/payment-method/Visa-Mastercard.webp",
        },
        {
          title: "Perfect Money",
          src: "/images/payment-method/perfect-money.png",
        },
        {
          title: "Pay Pro Global",
          src: "/images/payment-method/payproglobal.jfif",
        },
        {
          title: "Heleket",
          src: "/images/payment-method/heleket.png",
        },
        {
          title: "Fast Spring",
          src: "/images/payment-method/fast-spring.png",
        },
      ];
      await settings.save();
    }

    console.log("[getLayoutOrder] Returning methods:", settings.paymentMethods);
    return res.json({ paymentMethods: settings.paymentMethods });
  } catch (err) {
    console.error("[getLayoutOrder] Error:", err);
    res.status(500).json({ message: "Failed to fetch layout order" });
  }
};

// PUT update settings
exports.updateSettings = async (req, res) => {
  try {
    const updates = req.body;
    console.log("[updateSettings] Received updates:", Object.keys(updates));

    // WHITELIST: Only allow specific fields to be updated (prevent mass assignment)
    // Sensitive secrets are NOT allowed — they should be set via environment variables only
    const ALLOWED_FIELDS = [
      "maintenanceMode",
      "loginHeroStat",
      "loginSwiperSlides",
      "paymentMethods",
      "paymentCardOrder",
      "debounceApi",
    ];

    // Filter updates to only allowed fields
    const filteredUpdates = {};
    for (const key of Object.keys(updates)) {
      if (ALLOWED_FIELDS.includes(key)) {
        filteredUpdates[key] = updates[key];
      } else {
        console.warn(`[updateSettings] Rejected disallowed field: ${key}`);
      }
    }

    if (Object.keys(filteredUpdates).length === 0) {
      return res.status(400).json({ message: "No valid settings to update" });
    }

    console.log("[updateSettings] Allowed fields to update:", Object.keys(filteredUpdates));

    // Update the only document
    let settings = await SystemSetting.findOne({});
    if (!settings) {
      console.log("[updateSettings] No settings found, creating new one");
      settings = new SystemSetting({
        paymentMethods: [
          {
            title: "Credit/Debit Card (alternative)",
            src: "/images/payment-method/Visa-Mastercard.webp",
          },
          {
            title: "Perfect Money",
            src: "/images/payment-method/perfect-money.png",
          },
          {
            title: "Pay Pro Global",
            src: "/images/payment-method/payproglobal.jfif",
          },
          {
            title: "Heleket",
            src: "/images/payment-method/heleket.png",
          },
          {
            title: "Fast Spring",
            src: "/images/payment-method/fast-spring.png",
          },
        ],
      });
    }

    for (const key in filteredUpdates) {
      if (key === "paymentCardOrder") {
        // Backward compatibility: convert old format to new format
        console.log(`[updateSettings] Updating via old paymentCardOrder format`);
        const defaultMethods = [
          {
            title: "Credit/Debit Card (alternative)",
            src: "/images/payment-method/Visa-Mastercard.webp",
          },
          {
            title: "Perfect Money",
            src: "/images/payment-method/perfect-money.png",
          },
          {
            title: "Pay Pro Global",
            src: "/images/payment-method/payproglobal.jfif",
          },
          {
            title: "Heleket",
            src: "/images/payment-method/heleket.png",
          },
          {
            title: "Fast Spring",
            src: "/images/payment-method/fast-spring.png",
          },
        ];

        // Reorder paymentMethods based on paymentCardOrder
        const orderedMethods = filteredUpdates[key]
          .map((title) => defaultMethods.find((m) => m.title === title))
          .filter(Boolean);

        settings.paymentMethods = orderedMethods;
      } else {
        console.log(`[updateSettings] Setting ${key} to:`, filteredUpdates[key]);
        settings[key] = filteredUpdates[key];
      }
    }

    console.log("[updateSettings] Before save, paymentMethods:", settings.paymentMethods);
    await settings.save();
    console.log("[updateSettings] After save, paymentMethods:", settings.paymentMethods);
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
