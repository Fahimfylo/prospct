import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function AddCoupon() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    code: "",
    discountAmount: 0,
    discountPercentage: 0,
    isActive: true,
    validUntil: "",
    usageLimit: 0,
    timesUsed: 0,
  });

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = Cookies.get("adminAccessToken");

    if (!formData.code || (!formData.discountAmount && !formData.discountPercentage)) {
      alert("Coupon code and either discount amount or percentage are required.");
      return;
    }

    setLoading(true);
    try {
      await axios.post(
        `${BASE_URL}/api/coupons/addCoupon`,
        formData,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      alert("Coupon added successfully!");
      navigate("/admin/coupons");
    } catch (error) {
      setError(error?.response?.data?.message || "Error adding coupon.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigate("/admin/coupons");
  };

  return (
    <AdminComponent>
      <div className="max-w-2xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-6 py-8 border border-gray-300 rounded bg-white shadow-lg"
        >
          <h2 className="text-2xl font-bold mb-4">Add Coupon</h2>

          {/* Coupon Code */}
          <div>
            <label className="block text-sm font-medium mb-2">Coupon Code:</label>
            <input
              type="text"
              name="code"
              value={formData.code}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Discount Amount */}
          <div>
            <label className="block text-sm font-medium mb-2">Discount Amount:</label>
            <input
              type="number"
              name="discountAmount"
              value={formData.discountAmount}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
          </div>

          {/* Discount Percentage */}
          <div>
            <label className="block text-sm font-medium mb-2">Discount Percentage:</label>
            <input
              type="number"
              name="discountPercentage"
              value={formData.discountPercentage}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
          </div>

          {/* Valid Until */}
          <div>
            <label className="block text-sm font-medium mb-2">Valid Until:</label>
            <input
              type="date"
              name="validUntil"
              value={formData.validUntil}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Usage Limit */}
          <div>
            <label className="block text-sm font-medium mb-2">Usage Limit:</label>
            <input
              type="number"
              name="usageLimit"
              value={formData.usageLimit}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Times Used */}
          <div>
            <label className="block text-sm font-medium mb-2">Times Used:</label>
            <input
              type="number"
              name="timesUsed"
              value={formData.timesUsed}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              disabled
            />
          </div>

          {/* Is Active */}
          <div className="flex items-center">
            <input
              type="checkbox"
              name="isActive"
              checked={formData.isActive}
              onChange={handleInputChange}
              className="mr-2"
            />
            <label className="text-sm font-medium">Is Active</label>
          </div>

          {/* Buttons */}
          <div className="flex space-x-4">
            <button
              type="submit"
              className="bg-blue-500 text-white px-4 py-1.5 rounded-sm"
              disabled={loading}
            >
              {loading ? "Adding..." : "Add Coupon"}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="bg-gray-500 text-white px-4 py-1.5 rounded-sm"
            >
              Cancel
            </button>
          </div>

          {error && <div className="text-red-500 mt-2">{error}</div>}
        </form>
      </div>
    </AdminComponent>
  );
}
