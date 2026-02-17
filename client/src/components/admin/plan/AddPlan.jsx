import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function AddPlan() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [plans, setPlans] = useState([]);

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
    },
    recommended: false,
    duration: "yearly",
    status: "active",
    type: "custom",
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
        const response = await axios.get(`${BASE_URL}/api/plans`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        setPlans(response.data.plans || []);
      } catch (err) {
        setError(err?.response?.data?.message || "Error fetching plans.");
      } finally {
        setLoading(false);
      }
    };

    fetchPlanData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = Cookies.get("adminAccessToken");

    const validatedData = {
      ...formData,
      pricing: {
        monthly: {
          price: +formData.pricing.monthly.price || 0,
          discount: +formData.pricing.monthly.discount || 0,
        },
        yearly: {
          price: +formData.pricing.yearly.price || 0,
          discount: +formData.pricing.yearly.discount || 0,
        },
      },
    };

    try {
      await axios.post(`${BASE_URL}/api/plans/addPlan`, validatedData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      alert("Plan added successfully!");
      navigate("/admin/plans");
    } catch (error) {
      console.error("Error adding plan:", error);
      alert(error?.response?.data?.message || "Error adding plan.");
    }
  };

  const handleCancel = () => {
    navigate(-1);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name.includes(".")) {
      const [parentKey, childKey] = name.split(".");
      setFormData((prevData) => ({
        ...prevData,
        [parentKey]: {
          ...prevData[parentKey],
          [childKey]:
            type === "checkbox" ? checked : type === "number" ? +value : value,
        },
      }));
    } else {
      setFormData((prevData) => ({
        ...prevData,
        [name]:
          type === "checkbox" ? checked : type === "number" ? +value : value,
      }));
    }
  };

  return (
    <AdminComponent>
      <div className="max-w-2xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-6 py-8 border border-gray-300 rounded bg-white shadow-lg"
        >
          <h2 className="text-2xl font-bold mb-4">Add Plan</h2>
          console.log("Add plan page")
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
            <label className="block text-sm font-medium mb-2">
              Plan Description:
            </label>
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
              <label className="block text-sm font-medium">
                Monthly Price:
              </label>
              <input
                type="number"
                name="pricing.monthly.price"
                value={formData.pricing.monthly.price}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium">
                Monthly Discount:
              </label>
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
              <label className="block text-sm font-medium">
                Yearly Discount:
              </label>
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
              <label className="block text-sm font-medium mb-2">
                Email Credits:
              </label>
              <input
                type="number"
                name="features.emailCredits.max"
                value={formData.features.emailCredits.max}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Phone Credits:
              </label>
              <input
                type="number"
                name="features.phoneCredits.max"
                value={formData.features.phoneCredits.max}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Verification Credits:
              </label>
              <input
                type="number"
                name="features.verificationCredits.max"
                value={formData.features.verificationCredits.max}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Export Credits:
              </label>
              <input
                type="number"
                name="features.exportCredits.max"
                value={formData.features.exportCredits.max}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                API Access:
              </label>
              <input
                type="checkbox"
                name="features.apiAccess"
                checked={formData.features.apiAccess}
                onChange={handleChange}
                className="mr-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Priority Support:
              </label>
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
            <label className="block text-sm font-medium mb-2">
              Recommended:
            </label>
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
              Add Plan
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
