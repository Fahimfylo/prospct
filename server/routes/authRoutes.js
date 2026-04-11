const express = require("express");
const authController = require("../controllers/authController");
const planController = require("../controllers/planController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register",  authController.registration, planController.initializeFreePlanSubscription);
router.post("/login", authController.login);
router.post("/verify-token", authController.verifyToken);
router.post("/logout", authController.logout);
router.post("/google-auth", authController.googleAuth);
router.post("/verify-otp", authController.verifyOtp);
router.post("/verify-registration", authController.verifyRegistrationOtp);
router.get("/me", authMiddleware, authController.getMe);
router.get("/telegram", authController.telegramAuth);
router.post("/telegram/callback", authController.telegramCallback);
router.get("/linkedin", authController.linkedinAuth);
router.get("/linkedin/login", authController.linkedinLogin);

// Password reset routes
router.post("/forgot-password", authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);

router.post("/adminLogin", authController.adminLogin);
router.post("/verify-admin-token", authController.verifyAdminToken);
router.post("/admin-logout", authController.adminLogout);


module.exports = router;
