import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function UpdateAdmin() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = location.state?.user || {};

  const [formData, setFormData] = useState({
    _id: user._id || "",
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    mobile: user.mobile || "",
    role: user.role || "",
    password: "",
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    // Update other fields as usual
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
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
        `${BASE_URL}/api/admins/update/${formData._id}`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      alert("Admin updated successfully");
      navigate("/admin/admins");
    } catch (error) {
      //console.log("Error updating admin:", error);
      alert("Error updating admin");
    }
  };

  return (
    <AdminComponent>
      <div className="max-w-2xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-6 py-8 border border-gray-300 rounded bg-white shadow-lg"
        >
          <h2 className="text-2xl font-bold mb-4">Update Admin</h2>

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
              {/* <option value="user">User</option> */}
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
              Update Admin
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
