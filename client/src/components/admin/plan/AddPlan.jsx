import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import {
  RiPriceTag3Line,
  RiArrowLeftLine,
  RiInformationLine,
  RiMoneyDollarCircleLine,
  RiStackLine,
  RiSettings4Line,
} from "react-icons/ri";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

const InputWrapper = ({ label, children }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
      {label}
    </label>
    {children}
  </div>
);

export default function AddPlan() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planType = searchParams.get("type") || "official";
  const isCustom = planType === "custom";
  const assignedEmail = searchParams.get("assignedEmail");
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    pricing: {
      monthly: { price: 0, discount: 0 },
      yearly: { price: 0, discount: 0 },
    },
    features: {
      emailCredits: { max: 0 },
      phoneCredits: { max: 0 },
      verificationCredits: { max: 0 },
      exportCredits: { max: 0 },
      apiAccess: false,
      prioritySupport: false,
      customFeatures: [],
    },
    recommended: false,
    duration: "yearly",
    status: "active",
    type: planType,
    assigned: [],
    maxUsers: 1,
  });

  useEffect(() => {
    if (!isCustom || !assignedEmail) return;
    const fetchUsersAndMatch = async () => {
      const token = Cookies.get("adminAccessToken");
      if (!token) return;
      try {
        const res = await axios.get(`${BASE_URL}/api/users`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const allUsers = res.data?.users || res.data?.data || [];
        const matched = allUsers.find((u) => u.email === assignedEmail);
        if (matched) {
          setFormData((prev) => ({ ...prev, assigned: [assignedEmail] }));
        }
      } catch (err) {
        console.error("Error fetching users for assignment match:", err);
      }
    };
    fetchUsersAndMatch();
  }, [isCustom, assignedEmail]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const token = Cookies.get("adminAccessToken");

    // Calculate final discounted prices to send to backend
    const calculateFinalPrice = (price, discount) => {
      const finalPrice = price - (price * discount / 100);
      return Math.round(finalPrice * 100) / 100;
    };

    const validatedData = {
      ...formData,
      maxUsers: formData.maxUsers || 1,
      pricing: {
        monthly: {
          price: calculateFinalPrice(+formData.pricing.monthly.price || 0, +formData.pricing.monthly.discount || 0),
          discount: +formData.pricing.monthly.discount || 0,
        },
        yearly: {
          price: calculateFinalPrice(+formData.pricing.yearly.price || 0, +formData.pricing.yearly.discount || 0),
          discount: +formData.pricing.yearly.discount || 0,
        },
      },
      type: planType,
    };

    const endpoint = isCustom ? `${BASE_URL}/api/custom-plans/addPlan` : `${BASE_URL}/api/plans/addPlan`;

    try {
      await axios.post(endpoint, validatedData, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 30000,
      });
      toast.success(isCustom ? "Custom plan created successfully!" : "Plan created successfully!");
      setTimeout(() => navigate(isCustom ? "/admin/custom-plans" : "/admin/plans"), 1500);
    } catch (error) {
      console.error("Error adding plan:", error);
      if (error.code === 'ECONNABORTED') {
        toast.error("Request timeout. Please check your connection and try again.");
      } else if (error.response) {
        toast.error(error.response.data.message || "Error adding plan.");
      } else if (error.request) {
        toast.error("No response from server. Please check if the server is running.");
      } else {
        toast.error(error.message || "Error adding plan.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name.includes(".")) {
      const keys = name.split(".");
      setFormData((prevData) => {
        let newData = { ...prevData };
        let current = newData;
        for (let i = 0; i < keys.length - 1; i++) {
          current[keys[i]] = { ...current[keys[i]] };
          current = current[keys[i]];
        }
        let val =
          type === "checkbox" ? checked : type === "number" ? +value : value;

        if (keys.includes("discount")) val = Math.min(Math.max(val, 0), 100);

        current[keys[keys.length - 1]] = val;

        // Auto-calculate yearly price when monthly price changes
        if (name === "pricing.monthly.price" && type === "number") {
          const monthlyPrice = +value || 0;
          newData.pricing.yearly.price = monthlyPrice * 12;
        }

        
        return newData;
      });
    } else {
      setFormData((prevData) => ({
        ...prevData,
        [name]:
          type === "checkbox" ? checked : type === "number" ? +value : value,
      }));
    }
  };

  const handleCustomFeatureChange = (index, value) => {
    setFormData((prevData) => {
      const updated = [...prevData.features.customFeatures];
      updated[index] = value;
      return {
        ...prevData,
        features: {
          ...prevData.features,
          customFeatures: updated,
        },
      };
    });
  };

  const addCustomFeature = () => {
    setFormData((prevData) => ({
      ...prevData,
      features: {
        ...prevData.features,
        customFeatures: [...prevData.features.customFeatures, ""],
      },
    }));
  };

  const removeCustomFeature = (index) => {
    setFormData((prevData) => {
      const updated = [...prevData.features.customFeatures];
      updated.splice(index, 1);
      return {
        ...prevData,
        features: {
          ...prevData.features,
          customFeatures: updated,
        },
      };
    });
  };

  const calculateDiscountedPrice = (basePrice, discount) => {
    const price = parseFloat(basePrice) || 0;
    const discountPercent = parseFloat(discount) || 0;
    return Math.round((price - (price * discountPercent / 100)) * 100) / 100;
  };

  return (
    <AdminComponent>
      <div className="max-w-4xl mx-auto p-4 md:p-6">
        <div className="flex items-center justify-between mb-8">
          <div>
            <button
              onClick={() => navigate(isCustom ? "/admin/custom-plans" : "/admin/plans")}
              className="flex items-center gap-1 text-sm text-sky-600 dark:text-sky-400 font-medium hover:underline mb-2"
            >
              <RiArrowLeftLine /> Back to {isCustom ? "Custom Plans" : "Plans"}
            </button>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100 tracking-tight flex items-center gap-2">
              <RiPriceTag3Line className="text-sky-500 dark:text-sky-400" /> {isCustom ? "Create Custom Plan" : "Create New Plan"}
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Details */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
            <div className="flex items-center gap-2 mb-6 pb-2 border-b border-gray-50 dark:border-gray-700">
              <RiInformationLine className="text-gray-400 dark:text-gray-500" />
              <h2 className="font-semibold text-gray-700 dark:text-gray-300">Basic Details</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <InputWrapper label="Plan Name">
                  {isCustom ? (
                    <input
                      type="text"
                      name="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Enter custom plan name"
                      className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                    />
                  ) : (
                    <select
                      name="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all cursor-pointer"
                    >
                      <option value="">Select a plan</option>
                      <option value="Free">Free</option>
                      <option value="Basic">Basic</option>
                      <option value="Professional">Professional</option>
                      <option value="Premium">Premium</option>
                    </select>
                  )}
                </InputWrapper>
              </div>
            </div>
          </div>

          {/* Pricing Strategy */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
            <div className="flex items-center gap-2 mb-6 pb-2 border-b border-gray-50 dark:border-gray-700">
              <RiMoneyDollarCircleLine className="text-gray-400 dark:text-gray-500" />
              <h2 className="font-semibold text-gray-700 dark:text-gray-300">Pricing Strategy</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Monthly Base ($)">
                  <input
                    type="number"
                    name="pricing.monthly.price"
                    value={formData.pricing.monthly.price}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
                <InputWrapper label="Monthly Discount (%)">
                  <input
                    type="number"
                    name="pricing.monthly.discount"
                    value={formData.pricing.monthly.discount}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Yearly Base ($)">
                  <input
                    type="number"
                    name="pricing.yearly.price"
                    value={formData.pricing.yearly.price}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
                <InputWrapper label="Yearly Discount (%)">
                  <input
                    type="number"
                    name="pricing.yearly.discount"
                    value={formData.pricing.yearly.discount}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
              </div>
            </div>

            {/* Discounted Prices Display */}
            <div className="mt-6 pt-6 border-t border-gray-100 dark:border-gray-700">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                <div className="bg-sky-50 dark:bg-sky-900/20 rounded-lg p-4">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-sky-700 dark:text-sky-300">
                      Monthly Final Price on ({formData.pricing.monthly.discount}%)
                    </span>
                    <span className="text-lg font-bold text-sky-800 dark:text-sky-200 mt-1">
                      ${calculateDiscountedPrice(formData.pricing.monthly.price, formData.pricing.monthly.discount).toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-green-700 dark:text-green-300">
                      Yearly Final Price on ({formData.pricing.yearly.discount}%)
                    </span>
                    <span className="text-lg font-bold text-green-800 dark:text-green-200 mt-1">
                      ${calculateDiscountedPrice(formData.pricing.yearly.price, formData.pricing.yearly.discount).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Resource Limits */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
            <div className="flex items-center gap-2 mb-6 pb-2 border-b border-gray-50 dark:border-gray-700">
              <RiStackLine className="text-gray-400 dark:text-gray-500" />
              <h2 className="font-semibold text-gray-700 dark:text-gray-300">Resource Limits</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              <InputWrapper label="Email Credits">
                <input
                  type="number"
                  name="features.emailCredits.max"
                  value={formData.features.emailCredits.max}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
              <InputWrapper label="Phone Credits">
                <input
                  type="number"
                  name="features.phoneCredits.max"
                  value={formData.features.phoneCredits.max}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
              <InputWrapper label="Verification Limits">
                <input
                  type="number"
                  name="features.verificationCredits.max"
                  value={formData.features.verificationCredits.max}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
              <InputWrapper label="Export Limits">
                <input
                  type="number"
                  name="features.exportCredits.max"
                  value={formData.features.exportCredits.max}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
            </div>
            <div className="mt-4">
              <InputWrapper label="Max Users (seats)">
                <input
                  type="number"
                  min={1}
                  name="maxUsers"
                  value={formData.maxUsers}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
            </div>
            
            <div className="mt-8 border-t border-gray-50 dark:border-gray-700 pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Custom Features</h3>
                <button
                  type="button"
                  onClick={addCustomFeature}
                  className="text-xs font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-900/30 hover:bg-sky-100 dark:hover:bg-sky-900/50 px-3 py-1.5 rounded-md transition-colors"
                >
                  + Add Feature
                </button>
              </div>
              <div className="space-y-3">
                {formData.features.customFeatures.map((feature, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <input
                      type="text"
                      value={feature}
                      onChange={(e) => handleCustomFeatureChange(index, e.target.value)}
                      placeholder={`Feature requirement ${index + 1}`}
                      className="flex-1 px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeCustomFeature(index)}
                      className="text-sm text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium px-2 py-2"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                {formData.features.customFeatures.length === 0 && (
                  <p className="text-xs text-gray-400 dark:text-gray-500 italic">No custom features added.</p>
                )}
              </div>
            </div>
          </div>

          {/* Configuration & Toggles */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
            <div className="flex items-center gap-2 mb-6 pb-2 border-b border-gray-50 dark:border-gray-700">
              <RiSettings4Line className="text-gray-400 dark:text-gray-500" />
              <h2 className="font-semibold text-gray-700 dark:text-gray-300">Configuration & Scope</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
              <InputWrapper label="Plan Duration Scheme">
                <select
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none cursor-pointer"
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="lifetime">Lifetime</option>
                </select>
              </InputWrapper>
              <InputWrapper label="Plan Publication Status">
                <button
                  type="button"
                  onClick={() =>
                    setFormData((p) => ({ ...p, status: p.status === "active" ? "inactive" : "active" }))
                  }
                  className={`py-2 px-4 rounded-lg font-medium border transition-all ${
                    formData.status === "inactive"
                      ? "bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50"
                      : "bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/50"
                  }`}
                >
                  {formData.status === "active" ? "Active" : "Inactive"}
                </button>
              </InputWrapper>
            </div>

            <div className="bg-gray-50/50 dark:bg-gray-900/50 p-6 flex flex-wrap gap-8 rounded-xl border border-gray-100 dark:border-gray-700">
              <label className="flex items-center space-x-3 cursor-pointer group">
                <input
                  type="checkbox"
                  name="features.apiAccess"
                  checked={formData.features.apiAccess}
                  onChange={handleChange}
                  className="w-4 h-4 text-sky-600 rounded border-gray-300 dark:border-gray-600 focus:ring-sky-500"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                  Enable API Access
                </span>
              </label>

              <label className="flex items-center space-x-3 cursor-pointer group">
                <input
                  type="checkbox"
                  name="features.prioritySupport"
                  checked={formData.features.prioritySupport}
                  onChange={handleChange}
                  className="w-4 h-4 text-sky-600 rounded border-gray-300 dark:border-gray-600 focus:ring-sky-500"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                  Priority Support
                </span>
              </label>

              <label className="flex items-center space-x-3 cursor-pointer group">
                <input
                  type="checkbox"
                  name="recommended"
                  checked={formData.recommended}
                  onChange={handleChange}
                  className="w-4 h-4 text-sky-600 rounded border-gray-300 dark:border-gray-600 focus:ring-sky-500"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                  Mark as Recommended Tag
                </span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-4 pt-4">
            <button
              type="button"
              onClick={() => navigate(isCustom ? "/admin/custom-plans" : "/admin/plans")}
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-10 py-2.5 bg-sky-600 text-white rounded-lg font-bold hover:bg-sky-700 transition-shadow shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-sky-200 rounded-full animate-spin"></div>
                  <span>Creating...</span>
                </>
              ) : (
                isCustom ? "Create Custom Plan" : "Create Plan"
              )}
            </button>
          </div>
        </form>
      </div>
    </AdminComponent>
  );
}
