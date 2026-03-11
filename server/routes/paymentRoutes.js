const express = require("express");
const paymentController = require("../controllers/paymentController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// stripe
router.post(
  "/stripe/create-checkout-session",
  paymentController.stripeCreateCheckoutSession,
);

// stripe webhook
router.post(
  "/stripe/webhook",
  express.raw({ type: "application/json" }),
  paymentController.stripeWebhook,
);

// fastspring checkout
router.post(
  "/fastspring/checkout",
  authMiddleware,
  paymentController.fastSpringCheckout,
);

// fastspring webhook
router.post(
  "/fastspring/webhook",
  paymentController.fastSpringWebhook,
);

// fastspring secure-payload (authenticated — generates server-signed checkout token)
router.post(
  "/fastspring/secure-payload",
  authMiddleware,
  paymentController.fastSpringSecurePayload,
);

// coinpayments
router.post("/coinpayments", paymentController.createCoinPaymentsPayment);
router.post("/coinpayments/ipn", paymentController.coinpaymentsIPN);

// perfectmoney
router.post(
  "/perfectmoney/checkout",
  authMiddleware,
  paymentController.perfectMoneyCheckout,
);

// paygobal
router.post(
  "/payproglobal/checkout",
  authMiddleware,
  paymentController.payProGlobalCheckout,
);
// payglobal ipn
router.post("/payproglobal/ipn", paymentController.PayProGlobalIPN);

// heleket
router.post(
  "/heleket/checkout",
  authMiddleware,
  paymentController.heleketCheckout,
);
// heleket ipn
router.post("/heleket/ipn", paymentController.heleketIPN);

module.exports = router;
