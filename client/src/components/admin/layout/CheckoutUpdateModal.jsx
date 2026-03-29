import { useState, useEffect } from "react";
import { FiCheckCircle, FiX } from "react-icons/fi";

export default function CheckoutUpdateModal({
  isOpen,
  onClose,
  onSave,
  method,
  mode = "edit", // 'edit' or 'add'
}) {
  const [formData, setFormData] = useState({ title: "", src: "" });
  const [imageError, setImageError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Initialize form data when modal opens or method changes
  useEffect(() => {
    if (isOpen && method) {
      setFormData({ title: method.title || "", src: method.src || "" });
      setImageError(false);
    } else if (isOpen && mode === "add") {
      setFormData({ title: "", src: "" });
      setImageError(false);
    }
  }, [isOpen, method, mode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (!formData.title.trim() || !formData.src.trim()) {
      alert("Title and image URL are required");
      return;
    }

    setIsSaving(true);
    try {
      await onSave(formData, method);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-gray-800 dark:to-purple-900/30 px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">
              {mode === "edit" ? "Update Payment Method" : "Add Payment Method"}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {mode === "edit"
                ? "Modify the payment method details"
                : "Create a new payment method"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition"
            disabled={isSaving}
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Title Input */}
          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 uppercase tracking-wider">
              Method Title
            </label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g., Credit Card / PayPal / Bitcoin"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-purple-500 transition"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Name of the payment method users will see
            </p>
          </div>

          {/* Image URL Input */}
          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 uppercase tracking-wider">
              Image URL / Path
            </label>
            <input
              type="text"
              name="src"
              value={formData.src}
              onChange={(e) => {
                handleChange(e);
                setImageError(false);
              }}
              placeholder="e.g., /images/payment-method/card.png"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-purple-500 transition"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Full path or URL to the payment method logo
            </p>
          </div>

          {/* Image Preview */}
          {formData.src && (
            <div className="p-4 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 flex flex-col items-center justify-center min-h-24">
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2">
                Preview
              </p>
              <img
                src={formData.src}
                alt="Method preview"
                className="max-h-14 object-contain"
                onError={() => setImageError(true)}
              />
              {imageError && (
                <p className="text-xs text-red-500 font-semibold mt-2">
                  Image failed to load
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-gray-50 dark:bg-gray-800/50 px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center gap-3 justify-end">
          <button
            onClick={onClose}
            disabled={isSaving}
            className="px-5 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-semibold text-sm transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg hover:opacity-90 font-semibold text-sm transition disabled:opacity-50 shadow-lg"
          >
            <FiCheckCircle size={16} />
            {isSaving ? "Saving..." : mode === "edit" ? "Update" : "Add"}
          </button>
        </div>
      </div>
    </div>
  );
}
