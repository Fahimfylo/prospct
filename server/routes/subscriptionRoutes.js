const express = require("express");
const subscriptionController = require("../controllers/subscriptionController");
const authMiddleware = require("../middleware/authMiddleware");
const workspaceContextMiddleware = require("../middleware/workspaceContextMiddleware");

const router = express.Router();

router.get("/", authMiddleware, workspaceContextMiddleware, subscriptionController.getAllSubscriptions);
router.get("/countTotalSubscriptions", authMiddleware, workspaceContextMiddleware, subscriptionController.countTotalSubscriptions);
router.get("/:subscriptionId", authMiddleware, workspaceContextMiddleware, subscriptionController.getSubscriptionById);
router.get("/search", authMiddleware, workspaceContextMiddleware, subscriptionController.getSubscriptionsBySearch);
router.post("/addsubscription", authMiddleware, workspaceContextMiddleware, subscriptionController.addSubscription);
router.delete("/delete/:subscriptionId", authMiddleware, workspaceContextMiddleware, subscriptionController.deleteSubscription);
router.put("/update/:subscriptionId", authMiddleware, workspaceContextMiddleware, subscriptionController.updateSubscription);




module.exports = router;
