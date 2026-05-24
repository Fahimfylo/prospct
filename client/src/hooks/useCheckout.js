import { useStripe } from "@stripe/react-stripe-js";
import { toast } from "react-toastify";
import axios from "axios";
import Cookies from "js-cookie";
import useFastSpringGateway from "../payment/gateway/FastSpring";
import API_CONFIG from "../utils/apiConstant";
import useStore from "../store/store";
import { useState } from "react";

const BASE_URL = API_CONFIG.API_ENDPOINT;

const useCheckout = ({
  selectedPlan,
  additionalCredits,
  payableAmount,
  isAnnually,
  setIsLoading,
  coupon,
}) => {
  const { user, addNotification } = useStore();
  const stripe = useStripe();
  const { pushToFastSpring } = useFastSpringGateway();
  const [isPayProModalOpen, setIsPayProModalOpen] = useState(false);
  const [payProCheckoutUrl, setPayProCheckoutUrl] = useState("");

  // ── Product Mapping (FastSpring Dashboard Sync) ───────────────────────────────────
  // CRITICAL: These paths must EXACTLY match the 'Path' column in 
  // FastSpring Dashboard > Catalog > Products (case-sensitive)
  // Test URL: https://prospct.test.onfastspring.com/basic
  const PRODUCT_PATH_MAP = {
    "Basic Plan": "basic",           // Path in FS Dashboard: basic
    "Professional": "professional", // Path in FS Dashboard: professional
    "Premium": "premium",           // Path in FS Dashboard: premium
    "Free": "free",                 // Path in FS Dashboard: free
  };

  const getProductId = () => {
    if (!selectedPlan) return null;
    // Get base path from mapping - these are the exact FastSpring Dashboard paths
    const basePath = PRODUCT_PATH_MAP[selectedPlan.name];
    if (basePath) {
      return basePath; // Use exact mapped path (e.g., "basic")
    }
    // Fallback to slugification only for unmapped plans
    return selectedPlan.name.toLowerCase().replace(/\s+/g, "-");
  };

  const createPaymentData = () => {
    const data = [];
    if (selectedPlan) {
      data.push({
        name: getProductId(),
        planId: selectedPlan._id,
        price: isAnnually
          ? selectedPlan.pricing.yearly.price
          : selectedPlan.pricing.monthly.price,
        type: "Plan",
        billingCycle: isAnnually ? "anually" : "monthly",
        quantity: 1,
      });
    }
    if (additionalCredits.quantity > 0) {
      data.push({
        name: `additional-credits (${additionalCredits.quantity})`,
        price: additionalCredits.price,
        type: "Credit",
        quantity: additionalCredits.quantity,
      });
    }
    return data;
  };

  const productData = createPaymentData();

  // ---------------------- FastSpring ----------------------
  const handleFastSpringCheckout = async () => {
    // ── Debug logging ───────────────────────────────────────────────────────────
    //console.log("[FastSpring Debug] selectedPlan:", selectedPlan);
    //console.log("[FastSpring Debug] isAnnually:", isAnnually);
    //console.log("[FastSpring Debug] getProductId():", getProductId());
    //console.log("[FastSpring Debug] additionalCredits:", additionalCredits);

    // ── Safeguard: Bypass FastSpring for Free Plans ($0) ──────────────────────────
    // FastSpring ignores $0 checkouts by default. For "Free" plans,
    // we should simply call the account activation logic directly if available.
    if (Number(payableAmount) === 0 && selectedPlan?.type === "free") {
      toast.info("Activating your Free Plan...");
      // For now, redirect to the internal free activation logic if needed
      // or simply show a message.
      return;
    }

    const items = [];
    if (selectedPlan) {
      const planProductId = getProductId();
      console.log("[FastSpring Debug] Plan product ID:", planProductId);
      items.push({
        product: planProductId,
        quantity: 1,
        price: isAnnually
          ? selectedPlan.pricing.yearly.price
          : selectedPlan.pricing.monthly.price,
      });
    }
    if (additionalCredits.quantity > 0) {
      console.log("[FastSpring Debug] Credits product ID: additional-credits");
      items.push({
        product: "additional-credits", // Ensure this matches your FastSpring Dashboard Path
        quantity: 1,
        price: additionalCredits.price,
      });
    }

    console.log("[FastSpring Debug] Final items array:", JSON.stringify(items, null, 2));
    console.log("[FastSpring Debug] REMINDER: Product paths must exactly match 'Path' column in FastSpring Dashboard > Catalog > Products");

    setIsLoading(true);
    toast.info("Preparing secure checkout...");
    try {
      await pushToFastSpring(user?.email, user?.firstName, user?.lastName, items, productData);
    } catch (err) {
      console.error("[FastSpring] Secure checkout failed:", err);
      const msg = err?.response?.data?.message || err.message || "FastSpring checkout failed";
      toast.error(msg);
      addNotification({
        title: "Checkout failed",
        message: msg,
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ---------------------- Stripe ----------------------
  const handleStripeCheckout = async () => {
    try {
      const discountDecimal = coupon?.discountPercentage
        ? coupon.discountPercentage / 100
        : 0;

      const discountedProductData = productData.map((item) => {
        const discount = item.price * discountDecimal;
        const discountedPrice = Math.max(0, item.price - discount);
        return { ...item, price: discountedPrice.toFixed(2) };
      });

      const { data } = await axios.post(
        `${BASE_URL}/api/payment/stripe/create-checkout-session`,
        discountedProductData,
        {
          headers: {
            Authorization: `Bearer ${Cookies.get("userAccessToken")}`,
          },
        },
      );

      const result = await stripe.redirectToCheckout({ sessionId: data.id });
      if (result.error) console.error(result.error.message);
    } catch (err) {
      console.log(err);
      const msg = err?.response?.data?.message || "Stripe checkout failed";
      toast.error(msg);
      addNotification({
        title: "Checkout failed",
        message: msg,
        type: "error",
      });
    }
  };

  // ---------------------- PerfectMoney ----------------------
  const handlePerfectMoneyCheckout = async () => {
    try {
      const discountDecimal = coupon?.discountPercentage
        ? coupon.discountPercentage / 100
        : 0;

      const finalAmount = Math.max(
        0,
        (payableAmount - payableAmount * discountDecimal).toFixed(2),
      );

      const { data } = await axios.post(
        `${BASE_URL}/api/payment/perfectmoney/checkout`,
        { amount: finalAmount, productData },
        {
          headers: { Authorization: `Bearer ${Cookies.get("userAccessToken")}` },
        },
      );

      const paymentWindow = window.open();
      paymentWindow.document.write(data);
    } catch (err) {
      console.log(err);
      const msg = "PerfectMoney checkout failed";
      toast.error(msg);
      addNotification({
        title: "Checkout failed",
        message: msg,
        type: "error",
      });
    }
  };

  // ---------------------- CoinPayments ----------------------
  const handleCoinPayment = async () => {
    try {
      const { data } = await axios.post(`${BASE_URL}/api/coin/payment`, {
        amount: payableAmount,
        email: user?.email,
        item_name: "Prospct",
      });
      //console.log(data);
    } catch (err) {
      console.log(err);
      const msg = err?.response?.data?.message || "CoinPayment failed";
      toast.error(msg);
      addNotification({
        title: "Checkout failed",
        message: msg,
        type: "error",
      });
    }
  };

  // ---------------------- PayProGlobal ----------------------
  const handlePayProGlobal = async () => {
    setIsLoading(true);
    try {
      const { data } = await axios.post(
        `${BASE_URL}/api/payment/payproglobal/checkout`,
        {
          productData,
          totalAmount: payableAmount,
          paymentGateway: "PayProGlobal",
          coupon,
        },
        {
          headers: {
            Authorization: `Bearer ${Cookies.get("userAccessToken")}`,
          },
        },
      );

      setPayProCheckoutUrl(data.url);
      setIsPayProModalOpen(true);
    } catch (err) {
      console.log(err);
      const msg = "PayProGlobal checkout failed";
      toast.error(msg);
      addNotification({
        title: "Checkout failed",
        message: msg,
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ---------------------- Heleket ----------------------
  const [heleketUrl, setHeleketUrl] = useState("");

  const handleHeleketCheckout = async () => {
    try {
      setIsLoading(true);

      const { data } = await axios.post(
        `${BASE_URL}/api/payment/heleket/checkout`,
        {
          productData,
          totalAmount: payableAmount,
          paymentGateway: "Heleket",
          coupon,
        },
        { headers: { Authorization: `Bearer ${Cookies.get("userAccessToken")}` } },
      );

      setHeleketUrl(data.url); // ✅ open modal with iframe
    } catch (err) {
      //console.log("Heleket error:", err?.response?.data || err.message);
      const msg = "Heleket checkout failed";
      toast.error(msg);
      addNotification({
        title: "Checkout failed",
        message: msg,
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    handleFastSpringCheckout,
    handleStripeCheckout,
    handlePerfectMoneyCheckout,
    handleCoinPayment,
    handlePayProGlobal,
    handleHeleketCheckout,
    isPayProModalOpen,
    setIsPayProModalOpen,
    payProCheckoutUrl,
    coupon,
  };
};

export default useCheckout;
