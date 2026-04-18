const dataController = require("../controllers/dataController");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const express = require("express");
const router = express.Router();

// Route to get total completed transactions and their total amount
router.get("/total-completed", adminMiddleware, dataController.getTotalCompletedTransactions);


// Route to get subscription statistics (counts for each subscription type)
router.get("/subscription-stats", adminMiddleware, dataController.getSubscriptionStatistics);

// Route to get total revenue for each plan type
router.get("/plan-revenue", authMiddleware, dataController.getPlanRevenueStatistics);

module.exports = router;
