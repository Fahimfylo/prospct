import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function AddTransaction() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [plans, setPlans] = useState([]);
  const [users, setUsers] = useState([]); // To populate user list

  const [formData, setFormData] = useState({
    userId: "",
    type: "PLAN & CREDIT PURCHASE", // Default transaction type
    status: "PENDING", // Default status
    totalAmount: 0,
    items: [
      {
        plan: { planId: "", name: "", price: 0, billingCycle: "monthly", quantity: 1 },
        credit: { name: "", quantity: 0, packagePrice: 0 }
      }
    ],
    paymentGateway: { name: "PayProGlobal" }, // Adjusted to object
  });

  useEffect(() => {
    const fetchData = async () => {
      const token = Cookies.get("adminAccessToken");
      if (!token) {
        setError("No token found. Please log in.");
        setLoading(false);
        return;
      }

      try {
        // Fetch plans and users
        const [plansResponse, usersResponse] = await Promise.all([
          axios.get(`${BASE_URL}/api/plans`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`${BASE_URL}/api/users`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        setPlans(plansResponse.data.plans || []);
        setUsers(usersResponse.data.users || []);
      } catch (err) {
        setError(err?.response?.data?.message || "Error fetching data.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleUserChange = (e) => {
    const { value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      userId: value,
    }));
  };

  const handlePlanChange = (e, index) => {
    const { value } = e.target;
    const selectedPlan = plans.find((plan) => plan.name === value);
    if (selectedPlan) {
      const updatedItems = [...formData.items];
      updatedItems[index].plan = {
        planId: selectedPlan._id,
        name: selectedPlan.name,
        price: selectedPlan.price,
        billingCycle: selectedPlan.billingCycle,
        quantity: 1, // Default quantity
      };
      setFormData((prevData) => ({
        ...prevData,
        items: updatedItems,
      }));
    }
  };

  const handleCreditChange = (e, index) => {
    const { name, value } = e.target;
    const updatedItems = [...formData.items];
    const [itemType, creditField] = name.split(".");

    updatedItems[index][itemType][creditField] = value;

    setFormData((prevData) => ({
      ...prevData,
      items: updatedItems,
    }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name === "paymentGateway.name") {
      setFormData((prevData) => ({
        ...prevData,
        paymentGateway: { ...prevData.paymentGateway, name: value }, // Update name inside paymentGateway object
      }));
    } else {
      setFormData((prevData) => ({
        ...prevData,
        [name]: value,
      }));
    }
  };

  const handleAddItem = () => {
    setFormData((prevData) => ({
      ...prevData,
      items: [
        ...prevData.items,
        {
          plan: { planId: "", name: "", price: 0, billingCycle: "monthly", quantity: 1 },
          credit: { name: "", quantity: 0, packagePrice: 0 },
        },
      ],
    }));
  };

  const handleRemoveItem = (index) => {
    const updatedItems = formData.items.filter((_, i) => i !== index);
    setFormData((prevData) => ({
      ...prevData,
      items: updatedItems,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = Cookies.get("adminAccessToken");

    if (!formData.userId || formData.items.length === 0) {
      alert("User and items are required.");
      return;
    }

    try {
      await axios.post(`${BASE_URL}/api/transactions`, formData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      alert("Transaction added successfully!");
      navigate("/admin/transactions");
    } catch (error) {
      console.error("Error adding transaction:", error);
      alert(error?.response?.data?.message || "Error adding transaction.");
    }
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <AdminComponent>
      <div className="max-w-2xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-6 py-8 border border-gray-300 rounded bg-white shadow-lg"
        >
          <h2 className="text-2xl font-bold mb-4">Add Transaction</h2>

          {/* User Selection */}
          <div>
            <label className="block text-sm font-medium mb-2">User:</label>
            <select
              name="userId"
              value={formData.userId}
              onChange={handleUserChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            >
              <option value="">Select a user</option>
              {users.map((user) => (
                <option key={user._id} value={user._id}>
                  {user.firstName} {user.lastName}
                </option>
              ))}
            </select>
          </div>

          {/* Plan and Credit Items */}
          {formData.items.map((item, index) => (
            <div key={index} className="space-y-4">
              {/* Plan Selection */}
              <div>
                <label className="block text-sm font-medium mb-2">Plan:</label>
                <select
                  name="plan"
                  value={item.plan.name}
                  onChange={(e) => handlePlanChange(e, index)}
                  className="w-full p-2 border border-gray-300 rounded-md"
                >
                  <option value="">Select a plan</option>
                  {plans.map((plan) => (
                    <option key={plan._id} value={plan.name}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Credit Fields */}
              <div>
                <label className="block text-sm font-medium mb-2">Credit:</label>
                <input
                  type="text"
                  name="credit.name"
                  value={item.credit.name}
                  onChange={(e) => handleCreditChange(e, index)}
                  className="w-full p-2 border border-gray-300 rounded-md"
                  placeholder="Credit Name"
                />
                <input
                  type="number"
                  name="credit.quantity"
                  value={item.credit.quantity}
                  onChange={(e) => handleCreditChange(e, index)}
                  className="w-full p-2 border border-gray-300 rounded-md"
                  placeholder="Quantity"
                />
                <input
                  type="number"
                  name="credit.packagePrice"
                  value={item.credit.packagePrice}
                  onChange={(e) => handleCreditChange(e, index)}
                  className="w-full p-2 border border-gray-300 rounded-md"
                  placeholder="Package Price"
                />
              </div>

              <button
                type="button"
                onClick={() => handleRemoveItem(index)}
                className="bg-red-500 text-white px-4 py-1.5 rounded-sm"
              >
                Remove Item
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={handleAddItem}
            className="bg-green-500 text-white px-4 py-1.5 rounded-sm"
          >
            Add Item
          </button>

          {/* Payment Gateway */}
          <div>
            <label className="block text-sm font-medium mb-2">Payment Gateway:</label>
            <input
              type="text"
              name="paymentGateway.name"
              value={formData.paymentGateway.name}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
          </div>

          {/* Submit and Cancel Buttons */}
          <div className="flex">
            <button
              type="submit"
              className="bg-blue-500 text-white px-4 py-1.5 rounded-sm"
            >
              Add Transaction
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
