const express = require("express");
const subscriptionController = require("../controllers/subscriptionController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authMiddleware, subscriptionController.getAllSubscriptions);
router.get("/countTotalSubscriptions", authMiddleware, subscriptionController.countTotalSubscriptions);
router.get("/:subscriptionId", authMiddleware, subscriptionController.getSubscriptionById);
router.get("/search", authMiddleware, subscriptionController.getSubscriptionsBySearch);
router.post("/addsubscription", authMiddleware, subscriptionController.addSubscription);
router.delete("/delete/:subscriptionId", authMiddleware, subscriptionController.deleteSubscription);
router.put("/update/:subscriptionId", authMiddleware, subscriptionController.updateSubscription);




module.exports = router;
