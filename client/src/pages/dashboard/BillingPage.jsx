import MainLayout from "../../components/layout/MainLayout";
import CreditsSlider from "../../components/plans-and-billings/CreditsSlider";
import PackageFeatures from "../../components/plans-and-billings/PackageFeatures";
import PackageSection from "../../components/plans-and-billings/PackageSection";
import CreditSummary from "../../components/plans-and-billings/CreditSummary";
import { useState } from "react";
import CheckoutModal from "../../components/plans-and-billings/CheckoutModal";
import CustomPlanCard from "../../components/plans-and-billings/CustomPlanCard";
import LoadingSpinner from "../../components/plans-and-billings/LoadingSpinner";
import useFetchPackages from "../../hooks/useFetchPackages";
import useCheckout from "../../hooks/useCheckout";
import PayProCheckoutModal from "../../components/plans-and-billings/PayProCheckoutModal";
import PricingCard from "../../components/plans-and-billings/PricingCard";
import axios from "axios";
import Cookies from "js-cookie";

export default function BillingPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [payableAmount, setPayableAmount] = useState(0);
  const [isAnnually, setIsAnnually] = useState(false);

  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isDiscountApplied, setIsDiscountApplied] = useState(false);

  const [additionalCredits, setAdditionalCredits] = useState({
    quantity: 0,
    price: 0,
  });

  const [isLoading, setIsLoading] = useState(false);

  const { plans, selectedPlan, setSelectedPlan } = useFetchPackages(
    isAnnually,
    setIsLoading,
  );

  const {
    handleFastSpringCheckout,
    handleStripeCheckout,
    handlePerfectMoneyCheckout,
    handlePayProGlobal,
    handleHeleketCheckout, // ✅ redirect type
    isPayProModalOpen,
    setIsPayProModalOpen,
    payProCheckoutUrl,
  } = useCheckout({
    selectedPlan,
    additionalCredits,
    payableAmount,
    isAnnually,
    setIsLoading,
    coupon,
  });

  const updatePayableAmount = (plan, annually) => {
    if (plan) {
      const amount = annually
        ? plan.pricing.yearly.price
        : plan.pricing.monthly.price;
      setPayableAmount(amount);
    }
  };

  const handlePlanSelection = (plan) => {
    setSelectedPlan(plan);
    updatePayableAmount(plan, isAnnually);
  };

  const handleBillingCycleChange = (annually) => {
    setIsAnnually(annually);
    updatePayableAmount(selectedPlan, annually);
  };

  // ✅ Correct checkout routing per gateway type
  const handleCheckout = (method) => {
    if (
      method === "Paypal" ||
      method === "Amazon Pay" ||
      method === "Google Pay" ||
      method === "Credit/Debit Card"
    ) {
      handleFastSpringCheckout();
    } else if (method === "Perfect Money") {
      handlePerfectMoneyCheckout();
    } else if (method === "Credit/Debit Card (alternative)") {
      handleStripeCheckout();
    } else if (method === "Pay Pro Global") {
      handlePayProGlobal(); // modal iframe
    } else if (method === "Heleket") {
      handleHeleketCheckout(); // full redirect
    }

    setIsModalOpen(false);
  };

  const handleInputChange = (event) => {
    setCouponCode(event.target.value);
    setError(null);
    setIsDiscountApplied(false);
  };

  const selectCoupon = async (event) => {
    event.preventDefault();
    setCoupon(null);
    setError(null);
    setLoading(true);

    if (!couponCode) {
      setError("Please enter a coupon code");
      setLoading(false);
      return;
    }

    if (isDiscountApplied) {
      setError("Discount has already been applied");
      setLoading(false);
      return;
    }

    try {
      const token = Cookies.get("accessToken");
      const response = await axios.get(
        `http://localhost:5000/api/coupons/code/${couponCode}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      const fetchedCoupon = response.data.coupon;

      if (fetchedCoupon && fetchedCoupon?.discountAmount) {
        setPayableAmount((prevAmount) =>
          parseFloat(
            Math.max(
              0,
              prevAmount * ((100 - fetchedCoupon.discountAmount) / 100),
            ),
          ).toFixed(2),
        );
        setCoupon(fetchedCoupon);
        setIsDiscountApplied(true);
      } else {
        setError("Invalid coupon or no discount available");
      }
    } catch (err) {
      setCoupon(null);
      const errorMessage =
        err.response?.data?.message || "Error fetching coupon";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <section className="box-border flex flex-col w-full min-h-full bg-gray-100 py-14">
        <div className="container relative w-full bg-white border border-gray-300 rounded-lg mb-22">
          <div className="py-6 text-xl font-semibold text-gray-900 border-b px-7">
            Choose your plan
          </div>

          {isLoading ? (
            <LoadingSpinner isLoading={isLoading} />
          ) : (
            <>
              <PackageSection
                plans={plans}
                selectedPlan={selectedPlan}
                setSelectedPlan={handlePlanSelection}
                isAnnually={isAnnually}
                setIsAnnually={handleBillingCycleChange}
              />
              <PricingCard cl/>

              <CreditsSlider
                basePlanPrice={
                  isAnnually
                    ? selectedPlan?.pricing.yearly.price
                    : selectedPlan?.pricing.monthly.price
                }
                setPayableAmount={setPayableAmount}
                initialCredits={
                  selectedPlan?.features.verificationCredits.max || 0
                }
                additionalCredits={additionalCredits}
                setAdditionalCredits={setAdditionalCredits}
              />

              <CreditSummary
                payableAmount={payableAmount}
                setIsModalOpen={setIsModalOpen}
                selectedPlan={selectedPlan}
                additionalCredits={additionalCredits}
              />
              <CustomPlanCard />

              <PackageFeatures price={payableAmount} />
            </>
          )}
        </div>

        <CheckoutModal
          isModalOpen={isModalOpen}
          setIsModalOpen={setIsModalOpen}
          payableAmount={payableAmount}
          selectedPlan={selectedPlan}
          isAnnually={isAnnually}
          onCheckOut={handleCheckout}
          additionalCredits={additionalCredits}
          setPayableAmount={setPayableAmount}
          loading={loading}
          error={error}
          handleInputChange={handleInputChange}
          selectCoupon={selectCoupon}
          couponCode={couponCode}
          coupon={coupon}
        />

        {/* Only PayPro uses modal */}
        <PayProCheckoutModal
          isOpen={isPayProModalOpen}
          checkoutUrl={payProCheckoutUrl}
          onClose={() => setIsPayProModalOpen(false)}
        />
      </section>
    </MainLayout>
  );
}
