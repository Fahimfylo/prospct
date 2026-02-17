import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function AddSubscription() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [users, setUsers] = useState([]);
  const [plans, setPlans] = useState([]);
  
  const [formData, setFormData] = useState({
    userId: "",
    planId: "",
    startDate: "",
    endDate: "",
    status: "active",
    billingCycle: "monthly",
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
        // Fetch users
        const usersResponse = await axios.get(`${BASE_URL}/api/users`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        // Fetch plans
        const plansResponse = await axios.get(`${BASE_URL}/api/plans`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        setUsers(usersResponse.data.users || []);
        setPlans(plansResponse.data.plans || []);
      } catch (err) {
        setError(err?.response?.data?.message || "Error fetching data.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = Cookies.get("adminAccessToken");

    if (!formData.userId || !formData.planId) {
      alert("Please select both a user and a plan.");
      return;
    }

    try {
      // POST request to add a subscription
      const response = await axios.post(
        `${BASE_URL}/api/subscriptions/addSubscription`,
        formData,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      alert("Subscription added successfully!");
      navigate("/admin/subscriptions"); // Redirect to the subscriptions list
    } catch (error) {
      console.error("Error adding subscription:", error);
      setError(error?.response?.data?.message || "Error adding subscription.");
    }
  };

  const handleCancel = () => {
    navigate(-1);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  return (
    <AdminComponent>
    
      <div className="max-w-2xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-6 py-8 border border-gray-300 rounded bg-white shadow-lg"
        >
          <h2 className="text-2xl font-bold mb-4">Add Subscription</h2>

          {/* Error Message */}
          {error && <div className="text-red-500 mb-4">{error}</div>}

          {/* User */}
          <div>
            <label className="block text-sm font-medium mb-2">Select User:</label>
            <select
              name="userId"
              value={formData.userId}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            >
              <option value="">Select User</option>
              {users.map((user) => (
                <option key={user._id} value={user._id}>
                  {user.name} - {user.email}
                </option>
              ))}
            </select>
          </div>

          {/* Plan */}
          <div>
            <label className="block text-sm font-medium mb-2">Select Plan:</label>
            <select
              name="planId"
              value={formData.planId}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            >
              <option value="">Select Plan</option>
              {plans.map((plan) => (
                <option key={plan._id} value={plan._id}>
                  {plan.name} - {plan.price}
                </option>
              ))}
            </select>
          </div>

          {/* Start Date */}
          <div>
            <label className="block text-sm font-medium mb-2">Start Date:</label>
            <input
              type="date"
              name="startDate"
              value={formData.startDate}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
          </div>

          {/* End Date */}
          <div>
            <label className="block text-sm font-medium mb-2">End Date:</label>
            <input
              type="date"
              name="endDate"
              value={formData.endDate}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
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

          {/* Billing Cycle */}
          <div>
            <label className="block text-sm font-medium mb-2">Billing Cycle:</label>
            <select
              name="billingCycle"
              value={formData.billingCycle}
              onChange={handleChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>

          {/* Submit and Cancel Buttons */}
          <div className="flex">
            <button
              type="submit"
              className="bg-blue-500 text-white px-4 py-1.5 rounded-sm"
            >
              Add Subscription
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
