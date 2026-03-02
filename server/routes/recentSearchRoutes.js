const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const recentSearchController = require("../controllers/recentSearchControllers");

const router = express.Router();

// Get recent searches (no limit)
router.get("/", authMiddleware, recentSearchController.getRecentSearches);

// Save a new recent search (called by frontend when filters changed)
router.post("/", authMiddleware, recentSearchController.createRecentSearch);

// Delete a recent search by id
router.delete("/:id", authMiddleware, recentSearchController.deleteRecentSearch);

module.exports = router;
