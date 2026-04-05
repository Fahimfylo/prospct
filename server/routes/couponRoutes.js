const express = require("express");
const router = express.Router();
const couponController = require("../controllers/couponController");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/", authMiddleware, couponController.getAllCoupons);
router.get("/search", authMiddleware, couponController.getCouponsBySearch);
router.get("/code/:couponCode", authMiddleware, couponController.getCouponWithCode);
router.get("/:id", authMiddleware, couponController.getCouponById);
router.post("/addCoupon", authMiddleware, couponController.createCoupon);
// router.post("/delete", authMiddleware, couponController.deleteAllCoupons);
router.put("/update/:id", authMiddleware, couponController.updateCoupon);
router.delete("/delete/:id", authMiddleware, couponController.deleteCoupon);


module.exports = router;
