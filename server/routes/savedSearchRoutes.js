const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const savedSearchController = require("../controllers/savedSearchController");
const router = express.Router();

// Get all saved searches for user
router.get("/", authMiddleware, savedSearchController.getSavedSearches);

router.post("/", authMiddleware, savedSearchController.addSaveSearch);
// Get savedSearch item by id
router.get(
  "/:searchId",
  authMiddleware,
  savedSearchController.getSavedSearchById,
);

// delete saved search
router.delete("/:id", authMiddleware, savedSearchController.deleteSavedSearch);

module.exports = router;
