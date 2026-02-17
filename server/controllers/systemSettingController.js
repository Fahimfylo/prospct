const SystemSetting = require("../models/SystemSetting");
const { refreshSettingsCache } = require("../utils/systemSettings");

// GET settings
// GET settings
exports.getSettings = async (req, res) => {
  try {
    const settings = await SystemSetting.findOne({}); // get the only document
    if (!settings)
      return res.status(404).json({ message: "No settings found" });

    // send the document as JSON
    res.json(settings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch settings" });
  }
};

// PUT update settings
exports.updateSettings = async (req, res) => {
  try {
    const updates = req.body; // { stripeSecretKey: "...", googleClientId: "..." }

    // Update the only document
    const settings = await SystemSetting.findOne({});
    if (!settings)
      return res.status(404).json({ message: "No settings found" });

    for (const key in updates) {
      settings[key] = updates[key];
    }

    await settings.save();
    await refreshSettingsCache();

    res.json({ message: "Settings updated successfully", settings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update settings" });
  }
};
