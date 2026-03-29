import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
    <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
      {label}
    </label>
    {children}
  </div>
);

export default function UpdatePlan() {
  const { planId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  
  const [formData, setFormData] = useState({
    name: "",
    description: "",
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
    type: "official",
  });

  useEffect(() => {
    const fetchPlanData = async () => {
      const token = Cookies.get("adminAccessToken");
      if (!token) {
        setError("No token found. Please log in.");
        setLoading(false);
        return;
      }
      try {
        const response = await axios.get(`${BASE_URL}/api/plans/${planId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const plan = response.data.plan;
        if (plan.features && !plan.features.customFeatures) {
          plan.features.customFeatures = [];
        }
        setFormData(plan);
      } catch (err) {
        setError(err?.response?.data?.message || "Error fetching plan.");
        toast.error("Failed to load plan details.");
      } finally {
        setLoading(false);
      }
    };
    fetchPlanData();
  }, [planId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const token = Cookies.get("adminAccessToken");

    const validatedData = {
      ...formData,
      pricing: {
        monthly: {
          price: +formData.pricing.monthly.price || 0,
          discount: Math.min(
            Math.max(+formData.pricing.monthly.discount || 0, 0),
            100,
          ),
        },
        yearly: {
          price: +formData.pricing.yearly.price || 0,
          discount: Math.min(
            Math.max(+formData.pricing.yearly.discount || 0, 0),
            100,
          ),
        },
      },
    };

    try {
      await axios.put(`${BASE_URL}/api/plans/${planId}`, validatedData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Plan updated successfully!");
      setTimeout(() => navigate("/admin/plans"), 1500);
    } catch (error) {
      console.error("Error updating plan:", error);
      toast.error(error?.response?.data?.message || "Error updating plan.");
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
        features: { ...prevData.features, customFeatures: updated },
      };
    });
  };

  const addCustomFeature = () => {
    setFormData((prevData) => ({
      ...prevData,
      features: {
        ...prevData.features,
        customFeatures: [...(prevData.features.customFeatures || []), ""],
      },
    }));
  };

  const removeCustomFeature = (index) => {
    setFormData((prevData) => {
      const updated = [...prevData.features.customFeatures];
      updated.splice(index, 1);
      return {
        ...prevData,
        features: { ...prevData.features, customFeatures: updated },
      };
    });
  };

  if (loading)
    return (
      <AdminComponent>
        <div className="fixed inset-0 flex items-center justify-center bg-white/80 backdrop-blur-sm">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 mb-4">
              <div className="w-12 h-12 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin"></div>
            </div>
            <p className="text-gray-600 font-medium">Loading plan data...</p>
          </div>
        </div>
      </AdminComponent>
    );

  return (
    <AdminComponent>
      <div className="max-w-4xl mx-auto p-4 md:p-6">
        <div className="flex items-center justify-between mb-8">
          <div>
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-1 text-sm text-sky-600 font-medium hover:underline mb-2"
            >
              <RiArrowLeftLine /> Back to Plans
            </button>
            <h1 className="text-2xl font-bold text-gray-800 tracking-tight flex items-center gap-2">
              <RiPriceTag3Line className="text-sky-500" /> Update Plan Details
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Details */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-2 mb-6 pb-2 border-b border-gray-50">
              <RiInformationLine className="text-gray-400" />
              <h2 className="font-semibold text-gray-700">Basic Details</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <InputWrapper label="Plan Name">
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
              </div>
              <div className="md:col-span-2">
                <InputWrapper label="Description">
                  <textarea
                    name="description"
                    required
                    rows="2"
                    value={formData.description}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
              </div>
            </div>
          </div>

          {/* Pricing Strategy */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-2 mb-6 pb-2 border-b border-gray-50">
              <RiMoneyDollarCircleLine className="text-gray-400" />
              <h2 className="font-semibold text-gray-700">Pricing Strategy</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Monthly Base ($)">
                  <input
                    type="number"
                    name="pricing.monthly.price"
                    value={formData.pricing.monthly.price}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
                <InputWrapper label="Monthly Discount (%)">
                  <input
                    type="number"
                    name="pricing.monthly.discount"
                    value={formData.pricing.monthly.discount}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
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
                    className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
                <InputWrapper label="Yearly Discount (%)">
                  <input
                    type="number"
                    name="pricing.yearly.discount"
                    value={formData.pricing.yearly.discount}
                    onChange={handleChange}
                    className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                  />
                </InputWrapper>
              </div>
            </div>
          </div>

          {/* Resource Limits */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-2 mb-6 pb-2 border-b border-gray-50">
              <RiStackLine className="text-gray-400" />
              <h2 className="font-semibold text-gray-700">Resource Limits</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              <InputWrapper label="Email Credits">
                <input
                  type="number"
                  name="features.emailCredits.max"
                  value={formData.features.emailCredits?.max || 0}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
              <InputWrapper label="Phone Credits">
                <input
                  type="number"
                  name="features.phoneCredits.max"
                  value={formData.features.phoneCredits?.max || 0}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
              <InputWrapper label="Verification Limits">
                <input
                  type="number"
                  name="features.verificationCredits.max"
                  value={formData.features.verificationCredits?.max || 0}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
              <InputWrapper label="Export Limits">
                <input
                  type="number"
                  name="features.exportCredits.max"
                  value={formData.features.exportCredits?.max || 0}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
                />
              </InputWrapper>
            </div>
            
            <div className="mt-8 border-t border-gray-50 pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-gray-700">Custom Features</h3>
                <button
                  type="button"
                  onClick={addCustomFeature}
                  className="text-xs font-bold text-sky-600 bg-sky-50 hover:bg-sky-100 px-3 py-1.5 rounded-md transition-colors"
                >
                  + Add Feature
                </button>
              </div>
              <div className="space-y-3">
                {formData.features.customFeatures?.map((feature, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <input
                      type="text"
                      value={feature}
                      onChange={(e) => handleCustomFeatureChange(index, e.target.value)}
                      placeholder={`Feature requirement ${index + 1}`}
                      className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeCustomFeature(index)}
                      className="text-sm text-red-500 hover:text-red-700 font-medium px-2 py-2"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                {(!formData.features.customFeatures || formData.features.customFeatures.length === 0) && (
                  <p className="text-xs text-gray-400 italic">No custom features added.</p>
                )}
              </div>
            </div>
          </div>

          {/* Configuration & Toggles */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-2 mb-6 pb-2 border-b border-gray-50">
              <RiSettings4Line className="text-gray-400" />
              <h2 className="font-semibold text-gray-700">Configuration & Scope</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
              <InputWrapper label="Plan Duration Scheme">
                <select
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  className="px-4 py-2 border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none cursor-pointer"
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
                      ? "bg-red-50 border-red-200 text-red-600 hover:bg-red-100"
                      : "bg-green-50 border-green-200 text-green-600 hover:bg-green-100"
                  }`}
                >
                  {formData.status === "active" ? "Active" : "Inactive"}
                </button>
              </InputWrapper>
            </div>

            <div className="bg-gray-50/50 p-6 flex flex-wrap gap-8 rounded-xl border border-gray-100">
              <label className="flex items-center space-x-3 cursor-pointer group">
                <input
                  type="checkbox"
                  name="features.apiAccess"
                  checked={formData.features.apiAccess || false}
                  onChange={handleChange}
                  className="w-4 h-4 text-sky-600 rounded border-gray-300 focus:ring-sky-500"
                />
                <span className="text-sm font-medium text-gray-700 group-hover:text-sky-600 transition-colors">
                  Enable API Access
                </span>
              </label>

              <label className="flex items-center space-x-3 cursor-pointer group">
                <input
                  type="checkbox"
                  name="features.prioritySupport"
                  checked={formData.features.prioritySupport || false}
                  onChange={handleChange}
                  className="w-4 h-4 text-sky-600 rounded border-gray-300 focus:ring-sky-500"
                />
                <span className="text-sm font-medium text-gray-700 group-hover:text-sky-600 transition-colors">
                  Priority Support
                </span>
              </label>

              <label className="flex items-center space-x-3 cursor-pointer group">
                <input
                  type="checkbox"
                  name="recommended"
                  checked={formData.recommended || false}
                  onChange={handleChange}
                  className="w-4 h-4 text-sky-600 rounded border-gray-300 focus:ring-sky-500"
                />
                <span className="text-sm font-medium text-gray-700 group-hover:text-sky-600 transition-colors">
                  Mark as Recommended Tag
                </span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-4 pt-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold text-gray-500 hover:text-gray-700 transition-colors disabled:opacity-50"
            >
              Discard Changes
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-10 py-2.5 bg-sky-600 text-white rounded-lg font-bold hover:bg-sky-700 transition-shadow shadow-md shadow-sky-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-sky-200 rounded-full animate-spin"></div>
                  <span>Saving...</span>
                </>
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </form>
      </div>
    </AdminComponent>
  );
}
