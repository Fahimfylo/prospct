const express = require("express");
const router = express.Router();
const {
  getSettings,
  updateSettings,
  getLayoutOrder,
  getPublicSettings,
  uploadSlideImage,
} = require("../controllers/systemSettingController");
const authMiddleware = require("../middleware/authMiddleware");
const { imageUpload } = require("../config/multerConfig");

// public endpoints
router.get("/layout-order", getLayoutOrder);
router.get("/public", getPublicSettings);

// admin upload endpoints
router.post(
  "/upload-slide-image",
  authMiddleware,
  imageUpload.single("image"),
  uploadSlideImage,
);

// admin-protected settings endpoints
router.get("/", authMiddleware, getSettings);
router.put("/", authMiddleware, updateSettings);

module.exports = router;
