import { useState, useRef, useEffect } from "react";
import useStore from "../../store/store";
import { useMutation } from "@tanstack/react-query";
import { deductCredits } from "../../api/mutation";
import { exportToCSV } from "../../utils/export";
import { toast } from "react-toastify";

const Exports = () => {
  const [isAnimatedVisible, setIsAnimatedVisible] = useState(false);
  const containerRef = useRef(null);
  const { isExportLeadsVisible, setExportLeadsVisible, filters, checkedItems } =
    useStore();

  const deductCreditMutation = useMutation({
    mutationFn: deductCredits,
    onError: (error) => {
      console.error("Error:", error);
    },
  });

  useEffect(() => {
    if (isExportLeadsVisible) {
      const timer = setTimeout(() => {
        setIsAnimatedVisible(true);
      }, 100); // Slight delay for smooth transition

      return () => clearTimeout(timer);
    } else {
      setIsAnimatedVisible(false);
    }
  }, [isExportLeadsVisible]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setExportLeadsVisible(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [setExportLeadsVisible]);

  const exportHandler = async () => {
    try {
      await deductCreditMutation.mutateAsync({
        type: "export",
        quantity: checkedItems.length,
      });

      exportToCSV(checkedItems);
      setExportLeadsVisible(false);
    } catch (error) {
      toast.error("Failed to deduct export credits. Please try again.");
      console.error("Export credit deduction error:", error);
      return;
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
          Please click the button below to start the export. You are exporting 2
          records. We will email you once the export is completed.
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
            Please note: Exporting existing records does not automatically
            enrich emails and mobile numbers. To enrich your existing records,
            visit the Search page, select your records, and then click "Enrich."
          </p>
        </div>

        <div className="flex justify-end space-x-4">
          <button
            className="px-4 py-2 text-gray-700 border rounded-md shadow-sm hover:bg-gray-300"
            onClick={() => setExportLeadsVisible(false)}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700"
            onClick={exportHandler}
          >
            Export records
          </button>
        </div>
      </div>
    </section>
  );
};

export default Exports;
