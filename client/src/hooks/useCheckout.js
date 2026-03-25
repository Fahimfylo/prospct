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
  // This mapping ensures that the plan names in MongoDB exactly match 
  // the 'Path' column in the FastSpring Dashboard (Catalog > Products).
  // Professional recommendation: Always use explicit mappings to avoid slug mismatches.
  const PRODUCT_PATH_MAP = {
    "Basic Plan": "basic",
    "Professional": "professional",
    "Premium": "premium",
  };

  const getProductId = () => {
    if (!selectedPlan) return null;
    // Fallback to slugification if not in the map
    const baseSlug =
      PRODUCT_PATH_MAP[selectedPlan.name] ||
      selectedPlan.name.toLowerCase().replace(/\s+/g, "-");
      
    return isAnnually ? `${baseSlug}-annually` : `${baseSlug}-monthly`;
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
  const handleFastSpringCheckout = () => {
    const items = [];
    if (selectedPlan) {
      items.push({
        product: getProductId(),
        quantity: 1,
        price: isAnnually
          ? selectedPlan.pricing.yearly.price
          : selectedPlan.pricing.monthly.price,
      });
    }
    if (additionalCredits.quantity > 0) {
      items.push({
        product: "additional-credits",
        quantity: 1,
        price: additionalCredits.price,
      });
    }

    pushToFastSpring(user?.email, user?.firstName, user?.lastName, items);
  };

  // ---------------------- Stripe ----------------------
  const handleStripeCheckout = async () => {
    try {
      const discountPercentage = coupon?.discountAmount
        ? coupon.discountAmount / 100
        : 0;

      const discountedProductData = productData.map((item) => {
        const discount = item.price * discountPercentage;
        const discountedPrice = Math.max(0, item.price - discount);
        return { ...item, price: discountedPrice.toFixed(2) };
      });

      const { data } = await axios.post(
        `${BASE_URL}/api/payment/stripe/create-checkout-session`,
        discountedProductData,
        {
          headers: {
            Authorization: `Bearer ${Cookies.get("accessToken")}`,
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
      const discountPercentage = coupon?.discountAmount
        ? coupon.discountAmount / 100
        : 0;

      const finalAmount = Math.max(
        0,
        (payableAmount - payableAmount * discountPercentage).toFixed(2),
      );

      const { data } = await axios.post(
        `${BASE_URL}/api/payment/perfectmoney/checkout`,
        { amount: finalAmount, date: Date.now() },
        {
          headers: { Authorization: `Bearer ${Cookies.get("accessToken")}` },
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
            Authorization: `Bearer ${Cookies.get("accessToken")}`,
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
        { headers: { Authorization: `Bearer ${Cookies.get("accessToken")}` } },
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
