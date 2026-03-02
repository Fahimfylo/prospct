const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const searchController = require("../controllers/searchController");

const router = express.Router();

router.post("/", authMiddleware, searchController.search);
router.post("/export", authMiddleware, searchController.exportContactsCsv);
router.post("/ids", authMiddleware, searchController.getItemDetailsByIds);
router.get("/enrich/findleads", authMiddleware, searchController.findLeads);
router.get("/filter-counts", authMiddleware, searchController.getFilterCounts);

module.exports = router;
