const customPlanController = require("../controllers/customPlanController");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const express = require("express");
const router = express.Router();

router.get("/", adminMiddleware, customPlanController.getCustomPlans);
router.get("/:id", adminMiddleware, customPlanController.getCustomPlanById);
router.post("/addPlan", adminMiddleware, customPlanController.addCustomPlan);
router.put("/:id", adminMiddleware, customPlanController.updateCustomPlan);
router.delete("/delete/:id", adminMiddleware, customPlanController.deleteCustomPlan);

module.exports = router;
