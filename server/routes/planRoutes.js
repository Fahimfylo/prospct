const planController = require("../controllers/planController");
const authMiddleware = require("../middleware/authMiddleware");

const express = require("express");
const router = express.Router();

router.get("/official", authMiddleware, planController.getOfficialPlans);
router.get("/", authMiddleware, planController.getPlans);
router.get("/:id", authMiddleware, planController.getPlanById);
router.post("/upgrade", authMiddleware, planController.upgradePlan);
router.post("/addPlan", authMiddleware, planController.addPlan); 
router.put("/:id", authMiddleware, planController.updatePlan);
router.delete("/delete/:id", authMiddleware, planController.deletePlan);


// router.post("/subscription-update", planController.updateAllUserSubscriptions);

module.exports = router;
