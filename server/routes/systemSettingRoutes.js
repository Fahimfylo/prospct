const express = require("express");
const router = express.Router();
const {
  getSettings,
  updateSettings,
} = require("../controllers/systemSettingController");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/", authMiddleware, getSettings);
router.put("/", authMiddleware, updateSettings);

module.exports = router;
