import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const FASTSPRING_CHECKOUT_KEY = "fs_checkout_data";

const FastSpringCheckoutPage = () => {
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(true);
  const [checkoutOpened, setCheckoutOpened] = useState(false);

  useEffect(() => {
    const storedData = localStorage.getItem(FASTSPRING_CHECKOUT_KEY);

    if (!storedData) {
      setError("No checkout session found. Please try again.");
      setIsProcessing(false);
      return;
    }

    try {
      const { securePayload, secureKey, redirectAfter } = JSON.parse(storedData);

      localStorage.removeItem(FASTSPRING_CHECKOUT_KEY);

      if (!window.fastspring?.builder) {
        setError("FastSpring checkout not loaded. Please refresh and try again.");
        setIsProcessing(false);
        return;
      }

      window.fastspring.builder.secure(securePayload, secureKey);

      const originalPopupClosed = window.onFSPopupClosed;
      window.onFSPopupClosed = function (orderRef) {
        if (orderRef?.id) {
          if (redirectAfter) {
            window.location.href = redirectAfter;
          } else {
            window.close();
          }
        } else {
          if (window.opener) {
            window.close();
          } else {
            navigate("/plans-and-billings");
          }
        }
        if (typeof originalPopupClosed === "function") {
          originalPopupClosed(orderRef);
        }
      };

      setTimeout(() => {
        try {
          window.fastspring.builder.checkout();
          setIsProcessing(false);
          setCheckoutOpened(true);
        } catch (err) {
          console.error("FastSpring checkout error:", err);
          setError("Failed to open checkout. Please try again.");
          setIsProcessing(false);
        }
      }, 200);
    } catch (err) {
      console.error("Failed to process checkout data:", err);
      setError("Invalid checkout session. Please try again.");
      setIsProcessing(false);
    }
  }, [navigate]);

  const handleGoBack = () => {
    if (window.opener) {
      window.close();
    } else {
      navigate("/plans-and-billings");
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
        {isProcessing ? (
          <>
            <div className="mb-6 flex justify-center">
              <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-2">
              Preparing Checkout...
            </h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              Please wait while we connect to FastSpring's secure payment system.
            </p>
          </>
        ) : error ? (
          <>
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg
                className="w-8 h-8 text-red-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-2">
              Checkout Error
            </h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">{error}</p>
            <button
              onClick={handleGoBack}
              className="px-6 py-2.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition font-medium"
            >
              Go Back to Billing
            </button>
          </>
        ) : (
          <>
            <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg
                className="w-8 h-8 text-blue-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-2">
              Checkout Window Open
            </h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm mb-2">
              A secure FastSpring payment window should have opened.
            </p>
            <p className="text-gray-400 dark:text-gray-500 text-xs">
              If you completed payment, this page will automatically close.
            </p>
            <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={handleGoBack}
                className="text-blue-500 hover:text-blue-600 text-sm font-medium"
              >
                ← Cancel and return to billing
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default FastSpringCheckoutPage;
