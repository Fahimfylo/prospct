import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function AddAdmin() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    mobile: "",
    password: "",
    role: "admin",
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((prevData) => ({ ...prevData, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = Cookies.get("adminAccessToken");

    if (
      !formData.email ||
      !formData.password ||
      !formData.firstName ||
      !formData.lastName
    ) {
      alert("First Name, Last Name, and Email are required.");
      return;
    }

    try {
      await axios.post(`${BASE_URL}/api/admins/addAdmin`, formData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      alert("Admin added successfully!");
      navigate("/admin/admins");
    } catch (error) {
      console.error("Error adding user:", error);
      alert(error?.response?.data?.message || "Error adding user.");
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
          <h2 className="text-2xl font-bold mb-4">Add Admin</h2>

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
              {/* <option value="superadmin">Super Admin</option> */}
              <option value="admin">Admin</option>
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
              required
            />
          </div>

          {/* Buttons */}
          <div className="flex">
            <button
              type="submit"
              className="bg-blue-500 text-white px-4 py-1.5 rounded-sm"
            >
              Add Admin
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
