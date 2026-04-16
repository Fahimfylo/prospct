const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const workspaceContextMiddleware = require("../middleware/workspaceContextMiddleware");
const searchController = require("../controllers/searchController");

const router = express.Router();

router.post("/", authMiddleware, workspaceContextMiddleware, searchController.search);
router.post("/export-csv", authMiddleware, workspaceContextMiddleware, searchController.exportContactsCsv);
router.post("/details", authMiddleware, workspaceContextMiddleware, searchController.getItemDetailsByIds);
router.post("/find-leads", authMiddleware, workspaceContextMiddleware, searchController.findLeads);
router.get("/filter-counts", authMiddleware, workspaceContextMiddleware, searchController.getFilterCounts);
router.post("/save-share-state", authMiddleware, workspaceContextMiddleware, searchController.saveShareState);
router.get("/share-state/:shareId", searchController.getShareState);

module.exports = router;
