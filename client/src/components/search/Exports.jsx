import { useState, useRef, useEffect } from "react";
import useStore from "../../store/store";
import { useMutation } from "@tanstack/react-query";
import { deductCredits } from "../../api/mutation";
import { toast } from "react-toastify";
import API_CONFIG from "../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;
// Allow up to 5 minutes for large CSV streams to complete before the browser aborts
const EXPORT_TIMEOUT_MS = 5 * 60 * 1000;

const Exports = () => {
  const [isAnimatedVisible, setIsAnimatedVisible] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showCreditModal, setShowCreditModal] = useState(false);
  const [creditError, setCreditError] = useState(null);
  const containerRef = useRef(null);
  const abortRef = useRef(null); // holds the AbortController for the in-flight fetch
  const {
    isExportLeadsVisible,
    setExportLeadsVisible,
    filters,
    checkedItems,
    user,
    refreshUser,
    addNotification,
  } = useStore();

  const deductCreditMutation = useMutation({
    mutationFn: deductCredits,
    onError: (error) => {
      console.error("Credit deduction error:", error);
      // Check for insufficient funds error
      if (error.response?.data?.error === "INSUFFICIENT_FUNDS") {
        const details = error.response.data.details;
        setCreditError({
          required: details.required,
          available: details.available,
          shortfall: details.shortfall,
          freeBalance: details.freeBalance,
          purchasedBalance: details.purchasedBalance,
        });
        setShowCreditModal(true);
      } else {
        toast.error(error.response?.data?.message || "Failed to deduct credits");
      }
    },
  });

  // Slide-in animation
  useEffect(() => {
    if (isExportLeadsVisible) {
      const timer = setTimeout(() => setIsAnimatedVisible(true), 100);
      return () => clearTimeout(timer);
    } else {
      setIsAnimatedVisible(false);
    }
  }, [isExportLeadsVisible]);

  // Click-outside to close
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setExportLeadsVisible(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [setExportLeadsVisible]);

  // If the modal is closed while a stream is in flight, abort the fetch
  useEffect(() => {
    if (!isExportLeadsVisible && abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, [isExportLeadsVisible]);

  const exportHandler = async () => {
    if (isExporting) return; // prevent double-clicks
    
    // FRONTEND VALIDATION: Check credits before API call
    const requiredCredits = checkedItems.length;
    const exportCredits = user?.credits?.exportCredits || {};
    const availableCredits = 
      (exportCredits.freeBalance || 0) + 
      (exportCredits.purchasedBalance || 0) + 
      (exportCredits.current || 0);
    
    // DEBUG: Log frontend credit check
    console.log("[DEBUG] Frontend Credit Check:", {
      exportCredits,
      freeBalance: exportCredits.freeBalance || 0,
      purchasedBalance: exportCredits.purchasedBalance || 0,
      current: exportCredits.current || 0,
      availableCredits,
      requiredCredits,
      shortfall: requiredCredits - availableCredits
    });
    
    if (availableCredits < requiredCredits) {
      setCreditError({
        required: requiredCredits,
        available: availableCredits,
        shortfall: requiredCredits - availableCredits,
        freeBalance: exportCredits.freeBalance || 0,
        purchasedBalance: exportCredits.purchasedBalance || 0,
        current: exportCredits.current || 0,
      });
      setShowCreditModal(true);
      return;
    }
    
    setIsExporting(true);

    // 1. Build AbortController so we can timeout or cancel the stream request
    const controller = new AbortController();
    abortRef.current = controller;

    // Auto-cancel if the server takes more than EXPORT_TIMEOUT_MS
    const timeoutId = setTimeout(() => {
      controller.abort();
      toast.error("Export timed out. Please try exporting a smaller selection.");
    }, EXPORT_TIMEOUT_MS);

    try {
      // 2. Deduct credits atomically BEFORE the stream starts
      await deductCreditMutation.mutateAsync({
        type: "export",
        quantity: checkedItems.length,
      });

      // 3. Read the radio-button export option
      const exportOptionChecked = document.querySelector(
        'input[name="exportOption"]:checked'
      )?.nextElementSibling?.innerText;
      const exportOption = exportOptionChecked?.includes("verified") ? "verified" : "all";

      const token = localStorage.getItem("accessToken");

      // 4. Fire the streaming fetch — signal lets us cancel/timeout mid-stream
      const response = await fetch(`${BASE_URL}/api/search/export`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          // Always send plain string IDs even if checkedItems contains full objects
          ids: checkedItems.map((item) =>
            typeof item === "object" ? item._id : item
          ),
          exportOption,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // 5. Surface server-side errors (sent as JSON before streaming starts)
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Session expired or invalid token. Please log in again.");
        }
        let serverMsg = response.statusText;
        try {
          const errBody = await response.json();
          serverMsg = errBody.message || errBody.error || serverMsg;
        } catch (_) {
          /* body was not JSON — fall back to statusText */
        }
        throw new Error(`Export failed: ${serverMsg}`);
      }

      // 6. Collect the streaming response into a Blob and trigger browser download
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = `prospct_export_${Date.now()}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(blobUrl);

      const successMessage = `Export successful! ${checkedItems.length} record${checkedItems.length !== 1 ? "s" : ""} downloaded.`;
      toast.success(successMessage);
      
      // Refresh user credits in the global store after successful deduction and export
      await refreshUser();
      
      addNotification({
        title: "CSV Export",
        message: successMessage,
        type: "success",
      });
      setExportLeadsVisible(false);
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === "AbortError") {
        // User or timeout triggered abort — toast was already shown by the timeout handler
        console.warn("Export fetch aborted:", error.message);
      } else {
        const errorMessage = error.message || "Failed to export data. Please try again.";
        toast.error(errorMessage);
        addNotification({
          title: "Export failed",
          message: errorMessage,
          type: "error",
        });
        console.error("Export error:", error);
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  return (
    <section
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-300 ease-out ${
        isExportLeadsVisible && filters.viewType === "saved"
          ? "opacity-100"
          : "opacity-0 pointer-events-none"
      }`}
    >
      {/* Background Mask */}
      <div className="absolute inset-0 bg-black bg-opacity-50"></div>

      <div
        ref={containerRef}
        className={`relative w-full p-6 text-sm bg-white md:w-1/2 transform transition-transform duration-300 ease-out rounded-lg shadow-lg ${
          isAnimatedVisible ? "scale-100" : "scale-0"
        }`}
      >
        <div className="flex items-center justify-between pb-2 mb-4 border-b">
          <h2 className="text-lg font-semibold">Export to CSV</h2>
          <button
            className="text-2xl text-red-500 hover:text-gray-700"
            onClick={() => setExportLeadsVisible(false)}
          >
            &times;
          </button>
        </div>

        <p className="mb-4 text-gray-600">
          You are exporting{" "}
          <span className="font-semibold text-blue-600">{checkedItems.length}</span>{" "}
          record{checkedItems.length !== 1 ? "s" : ""} to CSV. Large exports may
          take a few minutes — please keep this tab open.
        </p>

        <div className="mb-4">
          <label className="flex items-center mb-2">
            <input
              type="radio"
              name="exportOption"
              className="w-4 h-4 text-blue-600 form-radio"
              defaultChecked
            />
            <span className="ml-2">Export all emails</span>
          </label>
          <label className="flex items-center">
            <input
              type="radio"
              name="exportOption"
              className="w-4 h-4 text-blue-600 form-radio"
            />
            <span className="ml-2">Export verified emails only</span>
          </label>
        </div>

        <div className="p-4 mb-4 rounded bg-blue-50">
          <p className="text-sm text-blue-600">
            Please note: Exporting existing records does not automatically enrich
            emails and mobile numbers. To enrich your existing records, visit the
            Search page, select your records, and click &quot;Enrich.&quot;
          </p>
        </div>

        <div className="flex justify-end space-x-4">
          <button
            className="px-4 py-2 text-gray-700 border rounded-md shadow-sm hover:bg-gray-300 disabled:opacity-50"
            onClick={() => setExportLeadsVisible(false)}
            disabled={isExporting}
          >
            Cancel
          </button>
          <button
            className="flex items-center gap-2 px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
            onClick={exportHandler}
            disabled={isExporting || checkedItems.length === 0}
          >
            {isExporting && (
              <svg
                className="w-4 h-4 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8H4z"
                />
              </svg>
            )}
            {isExporting ? "Exporting…" : "Export records"}
          </button>
        </div>
      </div>

      {/* Insufficient Credits Modal */}
      {showCreditModal && creditError && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black bg-opacity-60"></div>
          <div className="relative w-full max-w-md p-6 bg-white rounded-lg shadow-xl">
            <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-red-100 rounded-full">
              <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            
            <h3 className="mb-2 text-xl font-semibold text-center text-gray-900">
              Insufficient Export Credits
            </h3>
            
            <p className="mb-4 text-center text-gray-600">
              You need <span className="font-semibold text-red-600">{creditError.required}</span> credits to export {creditError.required} record{creditError.required !== 1 ? 's' : ''}, but you only have <span className="font-semibold">{creditError.available}</span> available.
            </p>
            
            <div className="p-4 mb-4 space-y-2 text-sm bg-gray-50 rounded-lg">
              <div className="flex justify-between">
                <span className="text-gray-600">Free Credits:</span>
                <span className="font-medium">{creditError.freeBalance}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Purchased Credits:</span>
                <span className="font-medium">{creditError.purchasedBalance}</span>
              </div>
              {creditError.current > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Legacy Credits:</span>
                  <span className="font-medium">{creditError.current}</span>
                </div>
              )}
              <div className="pt-2 border-t">
                <div className="flex justify-between">
                  <span className="text-gray-600">Shortfall:</span>
                  <span className="font-semibold text-red-600">{creditError.shortfall}</span>
                </div>
              </div>
            </div>
            
            <div className="flex gap-3">
              <button
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300"
                onClick={() => setShowCreditModal(false)}
              >
                Cancel
              </button>
              <button
                className="flex-1 px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                onClick={() => {
                  window.location.href = '/dashboard/billing';
                }}
              >
                Top-up Credits
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default Exports;
