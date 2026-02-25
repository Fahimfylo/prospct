import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function UpdatePlan() {
  const { planId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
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
        // Ensure customFeatures exists even if not in DB
        if (plan.features && !plan.features.customFeatures) {
          plan.features.customFeatures = [];
        }
        setFormData(plan);
      } catch (err) {
        setError(err?.response?.data?.message || "Error fetching plan.");
      } finally {
        setLoading(false);
      }
    };
    fetchPlanData();
  }, [planId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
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
      alert("Plan updated successfully!");
      navigate("/admin/plans");
    } catch (error) {
      console.error("Error updating plan:", error);
      alert(error?.response?.data?.message || "Error updating plan.");
    }
  };

  const handleCancel = () => {
    navigate(-1);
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
        <div className="p-10 text-center">Loading plan details...</div>
      </AdminComponent>
    );

  return (
    <AdminComponent>
      <div className="max-w-4xl mx-auto p-6">
        <form
          onSubmit={handleSubmit}
          className="bg-white shadow-xl rounded-xl border border-gray-100 overflow-hidden"
        >
          {/* Header */}
          <div className="px-8 py-6 border-b border-gray-100 bg-gray-50/50">
            <h2 className="text-2xl font-bold text-gray-800">Update Plan</h2>
            <p className="text-sm text-gray-500 mt-1">
              Modify pricing and features for the "{formData.name}" tier.
            </p>
          </div>

          <div className="px-8 py-2 space-y-4">
            {/* Basic Info */}
            <section>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-blue-600 mb-4">
                Basic Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Plan Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    name="description"
                    rows="2"
                    value={formData.description}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    required
                  />
                </div>
              </div>
            </section>

            <hr className="border-gray-100" />

            {/* Pricing and Configuration */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              <section className="space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-blue-600">
                  Pricing Strategy
                </h3>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">
                        Monthly Price
                      </label>
                      <input
                        type="number"
                        name="pricing.monthly.price"
                        value={formData.pricing.monthly.price}
                        onChange={handleChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">
                        Monthly Disc.
                      </label>
                      <input
                        type="number"
                        name="pricing.monthly.discount"
                        value={formData.pricing.monthly.discount}
                        onChange={handleChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">
                        Yearly Price
                      </label>
                      <input
                        type="number"
                        name="pricing.yearly.price"
                        value={formData.pricing.yearly.price}
                        onChange={handleChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">
                        Yearly Disc.
                      </label>
                      <input
                        type="number"
                        name="pricing.yearly.discount"
                        value={formData.pricing.yearly.discount}
                        onChange={handleChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-blue-600">
                  Resource Limits
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    "emailCredits",
                    "phoneCredits",
                    "verificationCredits",
                    "exportCredits",
                  ].map((credit) => (
                    <div key={credit}>
                      <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">
                        {credit.replace("Credits", "")}
                      </label>
                      <input
                        type="number"
                        name={`features.${credit}.max`}
                        value={formData.features[credit]?.max}
                        onChange={handleChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <hr className="border-gray-100" />

            {/* Custom Features */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-blue-600">
                Custom Features
              </h3>
              <div className="space-y-2">
                {formData.features.customFeatures?.map((feature, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={feature}
                      onChange={(e) =>
                        handleCustomFeatureChange(index, e.target.value)
                      }
                      placeholder={`Custom Feature #${index + 1}`}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => removeCustomFeature(index)}
                      className="px-3 py-2 bg-red-500 text-white text-sm font-bold rounded-lg shadow-md hover:bg-red-600 transform active:scale-95 transition-all"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addCustomFeature}
                  className="px-8 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg shadow-md hover:bg-blue-700 transform active:scale-95 transition-all"
                >
                  Add Custom Feature
                </button>
              </div>
            </section>

            <hr className="border-gray-100" />

            {/* Status and Toggles */}
            <section className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Plan Duration
                  </label>
                  <select
                    name="duration"
                    value={formData.duration}
                    onChange={handleChange}
                    className="w-full p-2 border border-gray-300 rounded-lg bg-white outline-none"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="lifetime">Lifetime</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Status
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className={`w-full p-2 border rounded-lg font-medium outline-none ${formData.status === "active" ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"}`}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="bg-gray-50/50 p-4 rounded-lg border border-gray-100 flex flex-wrap gap-x-8 gap-y-3">
                {[
                  { label: "Enable API Access", name: "features.apiAccess" },
                  {
                    label: "Priority Support",
                    name: "features.prioritySupport",
                  },
                  { label: "Mark as Recommended", name: "recommended" },
                ].map((toggle) => (
                  <label
                    key={toggle.name}
                    className="flex items-center space-x-3 cursor-pointer group"
                  >
                    <input
                      type="checkbox"
                      name={toggle.name}
                      checked={
                        toggle.name.includes(".")
                          ? formData.features[toggle.name.split(".")[1]]
                          : formData[toggle.name]
                      }
                      onChange={handleChange}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300"
                    />
                    <span className="text-sm font-medium text-gray-700 group-hover:text-blue-600 transition-colors">
                      {toggle.label}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          </div>

          {/* Footer Actions */}
          <div className="px-8 py-6 bg-gray-50 border-t border-gray-100 flex justify-end space-x-4">
            <button
              type="button"
              onClick={handleCancel}
              className="px-8 py-2 bg-red-500 text-white text-sm font-bold rounded-lg shadow-md hover:bg-red-600 transform active:scale-95 transition-all"
            >
              Discard Changes
            </button>
            <button
              type="submit"
              className="px-8 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg shadow-md hover:bg-blue-700 transform active:scale-95 transition-all"
            >
              Update Plan
            </button>
          </div>
        </form>
      </div>
    </AdminComponent>
  );
}
