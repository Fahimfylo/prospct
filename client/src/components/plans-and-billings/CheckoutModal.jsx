import { useState } from "react";
import ModalStepOne from "./ModalStepOne";
import ModalStepTwo from "./ModalStepTwo";
import HeleketCard from "./HeleketCard"; // Heleket modal

const paymentMethods = [
  {
    title: "Credit/Debit Card (alternative)",
    src: "/images/payment-method/Visa-Mastercard.webp",
  },
  { title: "Perfect Money", src: "/images/payment-method/perfect-money.png" },
  {
    title: "Pay Pro Global",
    src: "/images/payment-method/payproglobal.jfif",
  },
  {
    title: "Heleket",
    src: "/images/payment-method/heleket.png",
  },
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
  clientSecret,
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
            paymentMethods={paymentMethods}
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
