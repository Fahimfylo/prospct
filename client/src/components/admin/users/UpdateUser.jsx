import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function UpdateUser() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = location.state?.user || {};
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [plans, setPlans] = useState([]);

  const [formData, setFormData] = useState({
    _id: user._id || "",
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    mobile: user.mobile || "",
    countryCode: user.countryCode || "",
    company: user.company || "",
    googleId: user.googleId || "",
    telegramId: user.telegramId || "",
    linkedInId: user.linkedInId || "",
    profilePicture: user.profilePicture || "",
    credits: user.credits || {
      emailCredits: { current: 0, max: 0 },
      phoneCredits: { current: 0, max: 0 },
      verificationCredits: { current: 0, max: 0 },
      exportCredits: { current: 0, max: 0 },
    },
    selectedPlan: user.plan?.name || "",
    selectedStatus: user.selectedStatus || "",
    selectedBillingCycle: user.selectedBillingCycle || "",
    isBlocked: user.isBlocked || false,
    role: user.role || "",
    password: "",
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

      //console.log(response.data);
      setPlans(response.data.plans);
    } catch (err) {
      console.error("Error fetching plan data:", err);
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
      // Preserve the current credits and only update the max credits
      const updatedCredits = {
        emailCredits: {
          ...formData.credits.emailCredits,
          max: selectedPlan.features.emailCredits?.max || 0,
        },
        phoneCredits: {
          ...formData.credits.phoneCredits,
          max: selectedPlan.features.phoneCredits?.max || 0,
        },
        verificationCredits: {
          ...formData.credits.verificationCredits,
          max: selectedPlan.features.verificationCredits?.max || 0,
        },
        exportCredits: {
          ...formData.credits.exportCredits,
          max: selectedPlan.features.exportCredits?.max || 0,
        },
      };

      setFormData((prevData) => ({
        ...prevData,
        selectedPlan: value,
        credits: updatedCredits,
      }));
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
  
    if (name.startsWith("credits.")) {
      const [_, creditType, creditField] = name.split(".");
  
      // When credits change, set the plan to "custom"
      setFormData((prevData) => {
        const updatedCredits = { ...prevData.credits };
        updatedCredits[creditType] = {
          ...updatedCredits[creditType],
          [creditField]: value ? Number(value) : 0,
        };
  
        return {
          ...prevData,
          credits: updatedCredits,
          selectedPlan: "custom",  // Change plan to "custom" when credits are updated
        };
      });
    } else {
      setFormData((prevData) => ({ ...prevData, [name]: value }));
    }
  };

  const handleBlockToggle = () => {
    setFormData((prevData) => ({
      ...prevData,
      isBlocked: !prevData.isBlocked,
    }));
  };

  const handleCancel = () => {
    navigate(-1); // Navigates back to the previous page
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = Cookies.get("adminAccessToken");

    try {
      await axios.put(
        `${BASE_URL}/api/users/update/${formData._id}`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert("User updated successfully");
      navigate("/admin/users");
    } catch (error) {
      console.error("Error updating user:", error);
      alert("Error updating user");
    }
  };

  return (
    <AdminComponent>
      <div className="max-w-2xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-6 py-8 border border-gray-300 rounded bg-white shadow-lg"
        >
          <h2 className="text-2xl font-bold mb-4">Update User</h2>

          {/* Name Fields */}
          <div className="flex space-x-4">
            <div className="w-1/2">
              <label className="block text-sm font-medium mb-2">
                First Name:
              </label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleInputChange}
                className="w-full p-2 border border-gray-300 rounded-md"
                required
              />
            </div>
            <div className="w-1/2">
              <label className="block text-sm font-medium mb-2">
                Last Name:
              </label>
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleInputChange}
                className="w-full p-2 border border-gray-300 rounded-md"
                required
              />
            </div>
          </div>

          {/* Email Field */}
          <div>
            <label className="block text-sm font-medium mb-2">Email:</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            />
          </div>

          {/* Mobile Field */}
          <div>
            <label className="block text-sm font-medium mb-2">Mobile:</label>
            <input
              type="text"
              name="mobile"
              value={formData.mobile}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
          </div>

          {/* Country Code */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Country Code:
            </label>
            <input
              type="text"
              name="countryCode"
              value={formData.countryCode}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
          </div>

          {/* Company */}
          <div>
            <label className="block text-sm font-medium mb-2">Company:</label>
            <input
              type="text"
              name="company"
              value={formData.company}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
          </div>

          {/* Plan Selection */}
          <div>
            <label className="block text-sm font-medium mb-2">Plan:</label>
            {loading && <p className="text-gray-500">Loading plans...</p>}
            {error && <div className="text-red-500">{error}</div>}
            {!loading && !error && (
              <select
                name="selectedPlan"
                value={formData.selectedPlan}
                onChange={handlePlanChange}
                className="w-full p-2 border border-gray-300 rounded-md"
              >
                {plans.map((plan) => (
                  <option key={plan._id} value={plan.name}>
                    {plan.name}
                  </option>
                ))}

                <option key="custom" value='custom'>
                    Custom
                  </option>

              </select>
            )}
            
          </div>

          {/* Credit Fields */}
          <div>
            <h3 className="text-lg font-semibold mb-2">Credits</h3>
            {Object.keys(formData.credits).map((creditType) => (
              <div key={creditType} className="space-y-2">
                <label className="block text-sm font-medium">
                  {creditType} Credits:
                </label>
                <div className="flex space-x-4">
                  <input
                    type="number"
                    name={`credits.${creditType}.current`}
                    value={formData.credits[creditType]?.current || 0}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 rounded-md"
                    required
                  />
                  <input
                    type="number"
                    name={`credits.${creditType}.max`}
                    value={formData.credits[creditType]?.max || 0}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 rounded-md"
                    required
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Block/Unblock Button */}
          <div>
            <button
              type="button"
              onClick={handleBlockToggle}
              className={`w-full p-2 text-white ${
                formData.isBlocked ? "bg-red-500" : "bg-green-500"
              } rounded-md`}
            >
              {formData.isBlocked ? "Unblock User" : "Block User"}
            </button>
          </div>

          {/* Role and Password */}
          <div>
            <label className="block text-sm font-medium mb-2">Role:</label>
            <select
              name="role"
              value={formData.role}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              required
            >
              <option value="admin">Admin</option>
              <option value="user">User</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Password:</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              className="w-full p-2 border border-gray-300 rounded-md"
              placeholder="Enter New password"
            />
            <small className="text-gray-500">
              Leave blank to keep the current password.
            </small>
          </div>

          {/* Action Buttons */}
          <div className="flex">
            <button
              type="submit"
              className="bg-blue-500 text-white px-4 py-1.5 rounded-sm"
            >
              Update User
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
