import { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function UpdatePlan() {
  const { planId } = useParams(); // To get the plan ID from the URL
  const location = useLocation();
  const navigate = useNavigate();
  const plan = location.state?.plan || {};
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    name: plan.name, // Plan name
    description: plan.description, // Plan description
    pricing: {
      monthly: { price: plan.pricing.monthly.price, discount: plan.pricing.monthly.price },
      yearly: { price: plan.pricing.yearly.price, discount: plan.pricing.yearly.price },
    },
    features: {
      emailCredits: { max: plan.features.emailCredits?.max },
      phoneCredits: { max: plan.features.phoneCredits?.max },
      verificationCredits: { max: plan.features.verificationCredits?.max },
      exportCredits: { max: plan.features.exportCredits?.max },
      apiAccess: plan.features.apiAccess,
      prioritySupport: plan.features.prioritySupport,
    },
    recommended: plan.recommended, // Is the plan recommended?
    duration: plan.duration, // Plan duration (monthly/yearly/lifetime)
    status: plan.status, // Plan status (active/inactive)
    type: plan.custom,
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
        setFormData(response.data.plan || {});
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

    if (!formData.name || !formData.description) {
      alert("Please fill in the plan name and description.");
      return;
    }

    try {
      await axios.put(`${BASE_URL}/api/plans/${planId}`, formData, {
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

    // Check if the name contains a dot, indicating a nested object
    if (name.includes(".")) {
      const [parentKey, childKey] = name.split(".");

      setFormData((prevData) => ({
        ...prevData,
        [parentKey]: {
          ...prevData[parentKey],
          [childKey]: type === "checkbox" ? checked : value,
        },
      }));
    } else {
      setFormData((prevData) => ({
        ...prevData,
        [name]: type === "checkbox" ? checked : value,
      }));
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <AdminComponent>
      <div className="max-w-2xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-6 py-8 border border-gray-300 rounded bg-white shadow-lg"
        >
          <h2 className="text-2xl font-bold mb-4">Update Plan</h2>

          {/* Plan Name */}
          <div>
            <label className="block text-sm font-medium mb-2">Plan Name:</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Plan Description */}
          <div>
            <label className="block text-sm font-medium mb-2">Plan Description:</label>
            <input
              type="text"
              name="description"
              value={formData.description}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Pricing */}
          <div>
            <h3 className="text-lg font-semibold mb-2">Pricing</h3>
            <div className="space-y-2">
              <label className="block text-sm font-medium">Monthly Price:</label>
              <input
                type="number"
                name="pricing.monthly.price"
                value={formData.pricing.monthly.price}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium">Monthly Discount:</label>
              <input
                type="number"
                name="pricing.monthly.discount"
                value={formData.pricing.monthly.discount}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium">Yearly Price:</label>
              <input
                type="number"
                name="pricing.yearly.price"
                value={formData.pricing.yearly.price}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium">Yearly Discount:</label>
              <input
                type="number"
                name="pricing.yearly.discount"
                value={formData.pricing.yearly.discount}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
          </div>

          {/* Features */}
          <div>
            <h3 className="text-lg font-semibold mb-2">Features</h3>
            <div>
              <label className="block text-sm font-medium mb-2">Email Credits:</label>
              <input
                type="number"
                name="features.emailCredits.max"
                value={formData.features.emailCredits.max}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Phone Credits:</label>
              <input
                type="number"
                name="features.phoneCredits.max"
                value={formData.features.phoneCredits.max}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Verification Credits:</label>
              <input
                type="number"
                name="features.verificationCredits.max"
                value={formData.features.verificationCredits.max}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Export Credits:</label>
              <input
                type="number"
                name="features.exportCredits.max"
                value={formData.features.exportCredits.max}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">API Access:</label>
              <input
                type="checkbox"
                name="features.apiAccess"
                checked={formData.features.apiAccess}
                onChange={handleChange}
                className="mr-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Priority Support:</label>
              <input
                type="checkbox"
                name="features.prioritySupport"
                checked={formData.features.prioritySupport}
                onChange={handleChange}
                className="mr-2"
              />
            </div>
          </div>

          {/* Recommended */}
          <div>
            <label className="block text-sm font-medium mb-2">Recommended:</label>
            <input
              type="checkbox"
              name="recommended"
              checked={formData.recommended}
              onChange={handleChange}
              className="mr-2"
            />
          </div>

          {/* Duration */}
          <div>
            <label className="block text-sm font-medium mb-2">Duration:</label>
            <select
              name="duration"
              value={formData.duration}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
              <option value="lifetime">Lifetime</option>
            </select>
          </div>

          <div>
  <label className="block text-sm font-medium mb-2">Type:</label>
  <select
    name="type"
    value={formData.type}
    onChange={handleChange}
    className="w-full p-2 border border-gray-300 rounded-md"
  >
    <option value="official">Official</option>
    <option value="custom">Custom</option>
  </select>
</div>


          {/* Status */}
          <div>
            <label className="block text-sm font-medium mb-2">Status:</label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* Submit and Cancel Buttons */}
          <div className="flex">
            <button
              type="submit"
              className="bg-blue-500 text-white px-4 py-1.5 rounded-sm"
            >
              Update Plan
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="bg-gray-500 text-white px-4 py-1.5 rounded-sm ml-3"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </AdminComponent>
  );
}
