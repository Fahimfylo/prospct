import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function UpdateTransaction() {
  const { transactionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const transaction = location.state?.transaction || {};  // Assuming transaction data is passed through state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [plans, setPlans] = useState([]);

  const [formData, setFormData] = useState({
    type: transaction.type || "",
    status: transaction.status || "",
    totalAmount: transaction.totalAmount || 0,
    items: transaction.items || [],
    paymentGateway: transaction.paymentGateway || { name: "" },  // Store the entire object
    createdAt: transaction.createdAt || "",
    updatedAt: transaction.updatedAt || "",
  });

  const fetchPlanData = async () => {
    const token = Cookies.get("adminAccessToken");

    if (!token) {
      setError("No token found, please log in.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${BASE_URL}/api/plans/`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setPlans(response.data.plans);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "An error occurred while fetching plan data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlanData();
  }, []);

  const handlePlanChange = (e) => {
    const { value } = e.target;
    const selectedPlan = plans.find((plan) => plan.name === value);

    if (selectedPlan) {
      const updatedItems = formData.items.map((item) => {
        if (item.plan) {
          return {
            ...item,
            plan: {
              ...item.plan,
              name: value,
              price: selectedPlan.price,
              billingCycle: selectedPlan.billingCycle,
            },
          };
        }
        return item;
      });

      setFormData((prevData) => ({
        ...prevData,
        items: updatedItems,
      }));
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name.startsWith("items.")) {
      const [_, index, field] = name.split(".");
      const updatedItems = [...formData.items];
      updatedItems[index] = {
        ...updatedItems[index],
        [field]: value,
      };

      setFormData((prevData) => ({
        ...prevData,
        items: updatedItems,
      }));
    } else if (name === "paymentGateway.name") {
      setFormData((prevData) => ({
        ...prevData,
        paymentGateway: {
          ...prevData.paymentGateway,
          name: value,
        },
      }));
    } else {
      setFormData((prevData) => ({ ...prevData, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = Cookies.get("adminAccessToken");

    try {
      await axios.put(
        `${BASE_URL}/api/transactions/update/${transactionId}`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert("Transaction updated successfully");
      navigate("/admin/transactions");
    } catch (error) {
      console.error("Error updating transaction:", error);
      alert("Error updating transaction");
    }
  };

  return (
    <AdminComponent>
      <div className="max-w-2xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-6 py-8 border border-gray-300 rounded bg-white shadow-lg"
        >
          <h2 className="text-2xl font-bold mb-4">Update Transaction</h2>

          {/* Type Field */}
          <div>
            <label className="block text-sm font-medium mb-2">Transaction Type:</label>
            <input
              type="text"
              name="type"
              value={formData.type}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Status Field */}
          <div>
            <label className="block text-sm font-medium mb-2">Status:</label>
            <select
              name="status"
              value={formData.status}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            >
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {/* Total Amount Field */}
          <div>
            <label className="block text-sm font-medium mb-2">Total Amount:</label>
            <input
              type="number"
              name="totalAmount"
              value={formData.totalAmount}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Items (Plan or Credit) */}
          <div>
            <h3 className="text-lg font-semibold mb-2">Items</h3>
            {formData.items.map((item, index) => (
              <div key={index} className="space-y-2">
                <label className="block text-sm font-medium mb-2">
                  Item {index + 1}:
                </label>

                {/* Plan Details */}
                {item.plan && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      name={`items.${index}.plan.name`}
                      value={item.plan.name}
                      onChange={handleInputChange}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    />
                    <input
                      type="number"
                      name={`items.${index}.plan.price`}
                      value={item.plan.price}
                      onChange={handleInputChange}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    />
                    <input
                      type="text"
                      name={`items.${index}.plan.billingCycle`}
                      value={item.plan.billingCycle}
                      onChange={handleInputChange}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    />
                    <input
                      type="number"
                      name={`items.${index}.plan.quantity`}
                      value={item.plan.quantity}
                      onChange={handleInputChange}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    />
                  </div>
                )}

                {/* Credit Details */}
                {item.credit && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      name={`items.${index}.credit.name`}
                      value={item.credit.name}
                      onChange={handleInputChange}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    />
                    <input
                      type="number"
                      name={`items.${index}.credit.quantity`}
                      value={item.credit.quantity}
                      onChange={handleInputChange}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    />
                    <input
                      type="number"
                      name={`items.${index}.credit.packagePrice`}
                      value={item.credit.packagePrice}
                      onChange={handleInputChange}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Payment Gateway */}
          <div>
            <label className="block text-sm font-medium mb-2">Payment Gateway:</label>
            <input
              type="text"
              name="paymentGateway.name"
              value={formData.paymentGateway.name}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Action Buttons */}
          <div className="flex">
            <button
              type="submit"
              className="bg-blue-500 text-white px-4 py-1.5 rounded-sm"
            >
              Update Transaction
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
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
