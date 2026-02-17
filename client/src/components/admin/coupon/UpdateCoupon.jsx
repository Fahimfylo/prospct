import { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function AddOrUpdateCoupon() {
  const location = useLocation();
  const navigate = useNavigate();
  const coupon = location.state?.coupon || {};
  const { couponId } = useParams(); // Retrieve coupon ID from URL params
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    _id: coupon._id || "",
    code: coupon.code,
    discountAmount: coupon.discountAmount,
    discountPercentage: coupon.discountPercentage,
    isActive: coupon.isActive,
    validUntil: coupon.validUntil,
    usageLimit: coupon.usageLimit,
    timesUsed: coupon.timesUsed,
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
      if (couponId) {
        // Update existing coupon
        await axios.put(
          `${BASE_URL}/api/coupons/update/${formData._id}`,
          formData,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        alert("Coupon updated successfully!");
      } else {
        // Add new coupon
        await axios.post(
          `${BASE_URL}/api/coupons`,
          formData,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        alert("Coupon added successfully!");
      }
      navigate("/admin/coupons");
    } catch (err) {
      setError(err?.response?.data?.message || "Error saving coupon.");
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
          <h2 className="text-2xl font-bold mb-4">
            {couponId ? "Update Coupon" : "Add Coupon"}
          </h2>

          {loading && <p className="text-gray-500">Loading...</p>}
          {error && <div className="text-red-500">{error}</div>}

          {!loading && (
            <>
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
                  value={formData.validUntil.split("T")[0]}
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
                  {loading ? "Saving..." : couponId ? "Update Coupon" : "Add Coupon"}
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="bg-gray-500 text-white px-4 py-1.5 rounded-sm"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </AdminComponent>
  );
}
