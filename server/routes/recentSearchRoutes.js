const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const recentSearchController = require("../controllers/recentSearchControllers");

const router = express.Router();

// Get last 8 recent searches
router.get("/", authMiddleware, recentSearchController.getRecentSearches);

module.exports = router;
