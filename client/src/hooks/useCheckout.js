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
  // All plans use a single generic product "b2bemail" with Quotable ON.
  // The actual price is set server-side via the Secure Payload (AES-128-ECB encrypted).
  // CRITICAL: This path must EXACTLY match the 'Path' column in 
  // FastSpring Dashboard > Catalog > Products (case-sensitive)
  const FASTSPRING_PRODUCT_PATH = "b2bemail";

  const getProductId = () => {
    return FASTSPRING_PRODUCT_PATH;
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

    // ── Safeguard: Bypass FastSpring for Free Plans ─────────────────────────────
    // FastSpring ignores $0 checkouts by default. For "Free" plans,
    // we bypass FastSpring entirely and activate the plan directly.
    const isFreePlan = selectedPlan?.type === "free" || selectedPlan?.name?.toLowerCase() === "free";
    if (isFreePlan) {
      toast.success("Free Plan activated! No payment required.");
      return;
    }

    const items = [];
    if (selectedPlan) {
      const planProductId = getProductId();
      const period = isAnnually ? "Yearly" : "Monthly";
      console.log("[FastSpring Debug] Plan product ID:", planProductId);
      items.push({
        product: planProductId,
        quantity: 1,
        price: isAnnually
          ? selectedPlan.pricing.yearly.price
          : selectedPlan.pricing.monthly.price,
        label: `${selectedPlan.name} - ${period}`,
      });
    }
    if (additionalCredits.quantity > 0) {
      console.log("[FastSpring Debug] Credits product ID:", FASTSPRING_PRODUCT_PATH);
      items.push({
        product: FASTSPRING_PRODUCT_PATH,
        quantity: 1,
        price: additionalCredits.price,
        label: `Additional Credits (${additionalCredits.quantity})`,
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

      setHeleketUrl(data.url);
      return data.url;
    } catch (err) {
      const serverMsg = err?.response?.data?.error || err.message;
      const msg = serverMsg || "Heleket checkout failed";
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
