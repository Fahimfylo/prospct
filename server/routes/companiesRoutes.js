const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const workspaceContextMiddleware = require("../middleware/workspaceContextMiddleware");
const companiesController = require("../controllers/companiesController");

const router = express.Router();

// Higher rate limit for companies since it's a core feature
const companiesLimiter = require("express-rate-limit")({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 1000 requests per 15 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});

// Companies routes
router.get("/", companiesLimiter, authMiddleware, workspaceContextMiddleware, companiesController.getCompanies);
router.get("/:id", companiesLimiter, authMiddleware, workspaceContextMiddleware, companiesController.getCompanyById);

module.exports = router;
