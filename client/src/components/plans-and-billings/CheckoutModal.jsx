import { useState, useEffect } from "react";
import axios from "axios";
import ModalStepOne from "./ModalStepOne";
import ModalStepTwo from "./ModalStepTwo";
import HeleketCard from "./HeleketCard"; // Heleket modal
import API_CONFIG from "../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

// fallback / default methods
const DEFAULT_PAYMENT_METHODS = [
  {
    title: "Credit/Debit Card (alternative)",
    src: "/images/payment-method/Visa-Mastercard.webp",
  },
  { title: "Perfect Money", src: "/images/payment-method/perfect-money.png" },
  {
    title: "Pay Pro Global",
    src: "/images/payment-method/payproglobal.jfif",
  },
  { title: "Heleket", src: "/images/payment-method/heleket.png" },
  { title: "Fast Spring", src: "/images/payment-method/fast-spring.png" },
];

const CheckoutModal = ({
  isModalOpen,
  setIsModalOpen,
  selectedPlan,
  isAnnually,
  payableAmount,
  setPayableAmount,
  onCheckOut,
  additionalCredits,
  loading,
  error,
  handleInputChange,
  selectCoupon,
  couponCode,
  coupon,
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedMethod, setSelectedMethod] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [note, setNote] = useState("");

  // ordered methods from server or defaults
  const [orderedMethods, setOrderedMethods] = useState(DEFAULT_PAYMENT_METHODS);

  // load order whenever the modal opens so changes take effect immediately
  useEffect(() => {
    const loadOrder = async () => {
      try {
        //console.log("Fetching payment methods from:", `${BASE_URL}/api/admin/settings/layout-order`);
        const res = await axios.get(
          `${BASE_URL}/api/admin/settings/layout-order`
        );
        //console.log("Payment methods response:", res.data);
        
        // Use new paymentMethods structure
        const methods = res.data.paymentMethods || res.data.paymentCardOrder || [];
        
        if (Array.isArray(methods) && methods.length > 0) {
          // Check if it's the new format (objects with {title, src})
          if (methods[0] && typeof methods[0] === 'object' && methods[0].src) {
            //console.log("Using new paymentMethods format:", methods);
            setOrderedMethods(methods);
          } else {
            // Old format (just titles) - map back to full objects
            //console.log("Converting old format to new:", methods);
            const sorted = methods
              .map((title) => {
                const found = DEFAULT_PAYMENT_METHODS.find((m) => m.title === title);
                return found;
              })
              .filter(Boolean);
            const rest = DEFAULT_PAYMENT_METHODS.filter(
              (m) => !methods.includes(m.title),
            );
            setOrderedMethods([...sorted, ...rest]);
          }
        } else {
          //console.log("No custom methods found, using defaults");
        }
      } catch (err) {
        console.error("Failed to load payment methods:", err.message, err.response?.data);
      }
    };
    if (isModalOpen) {
      //console.log("Modal opened, loading methods...");
      loadOrder();
    }
  }, [isModalOpen]);

  // Heleket modal
  const [heleketUrl, setHeleketUrl] = useState("");

  const closeModal = () => setIsModalOpen(false);

  const goToNextStep = () => {
    if (currentStep === 2 && selectedMethod) setCurrentStep(3);
    else setCurrentStep(2);
  };

  const goToPreviousStep = () => {
    setCurrentStep((prev) => (prev > 1 ? prev - 1 : prev));
  };

  const handleSelectMethod = (method) => {
    setSelectedMethod(method);
    switch (method) {
      case "credit_card":
        setNote("You have selected Credit Card. Ensure your card is ready.");
        break;
      case "Paypal":
        setNote(
          "This transaction will appear on your card statement as FS*Prospect",
        );
        break;
      case "Amazon Pay":
        setNote("You have selected Amazon Pay. Please use your bank details.");
        break;
      case "Heleket":
        setNote(
          "You have selected Heleket. Follow the instructions to complete payment.",
        );
        break;
      case "Fast Spring":
        setNote(
          "You have selected Fast Spring. You will be redirected to the Fast Spring checkout.",
        );
        break;
      default:
        setNote("");
    }
  };

  const handleCheckout = async (method) => {
    if (!method) return;
    setIsProcessing(true);

    try {
      if (method === "Heleket") {
        const url = await onCheckOut("Heleket");
        if (url) setHeleketUrl(url); // open Heleket iframe modal
      } else {
        await onCheckOut(method); // other payments
      }
    } catch (err) {
      console.error("Checkout error:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const renderModalContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <ModalStepOne
            selectedPlan={selectedPlan}
            isAnnually={isAnnually}
            payableAmount={payableAmount}
            additionalCredits={additionalCredits}
            goToNextStep={goToNextStep}
            setPayableAmount={setPayableAmount}
            loading={loading}
            error={error}
            handleInputChange={handleInputChange}
            selectCoupon={selectCoupon}
            couponCode={couponCode}
            coupon={coupon}
          />
        );
      case 2:
        return (
          <ModalStepTwo
            paymentMethods={orderedMethods}
            selectedMethod={selectedMethod}
            handleSelectMethod={handleSelectMethod}
            goToPreviousStep={goToPreviousStep}
            onCheckOut={handleCheckout}
            isProcessing={isProcessing}
            note={note}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div>
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="fixed inset-0 bg-black bg-opacity-50"
            onClick={closeModal}
          ></div>
          <div className="relative w-full max-w-xl p-6 mx-4 bg-white rounded-lg shadow-lg sm:mx-auto">
            <button
              className="absolute text-2xl text-gray-500 top-3 right-3 hover:text-red-700"
              onClick={closeModal}
            >
              &times;
            </button>

            <h2 className="mb-4 text-lg font-bold text-center text-blue-600">
              Checkout
            </h2>
            {renderModalContent()}
          </div>
        </div>
      )}

      {/* Heleket Modal */}
      <HeleketCard
        isOpen={!!heleketUrl}
        onClose={() => setHeleketUrl("")}
        checkoutUrl={heleketUrl}
      />
    </div>
  );
};

export default CheckoutModal;
