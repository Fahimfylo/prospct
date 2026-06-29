import { useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import useStore from "../../store/store";
import API_CONFIG from "../../utils/apiConstant";
import { showToastIfPopupDisabled } from "../../utils/notificationHelper";

export default function EnrichProfile({ contact }) {
  const navigate = useNavigate();
  const { setInitialFilters } = useStore();
  const {
    initials,
    name,
    email,
    linkedinUrl,
    location,
    title,
    company,
    organizationWebsite,
    employees,
    industry,
    keywords,
    _id,
    _source,
  } = contact || {};

  const [isSaving, setIsSaving] = useState(false);
  const BASE_URL = API_CONFIG.API_ENDPOINT;

  const handleSaveClick = async () => {
    if (!contact || !_id) {
      toast.error("No contact data to save");
      return;
    }

    setIsSaving(true);
    try {
      const token = localStorage.getItem("userAccessToken");
      const response = await axios.post(
        `${BASE_URL}/api/saved/add`,
        {
          savedItems: [{ _id }],
          listNames: [],
        },
        {
          headers: {
            Authorization: token ? `Bearer ${token}` : "",
          },
        }
      );

      if (response.status === 200) {
        showToastIfPopupDisabled("Contact saved successfully!");
      }
    } catch (error) {
      // console.error("Error saving contact:", error);
      const message =
        error.response?.data?.error || error.message || "Failed to save contact";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEmployeesClick = () => {
    if (!company) {
      toast.error("No company data available");
      return;
    }
    // Set the organizationName filter in the store
    setInitialFilters({ organizationName: [company] }, {});
    // Navigate to search page
    navigate("/search");
  };

  return (
    <div className="w-full mt-4 p-4 bg-white border-b border-gray-200 shadow">
      <div>
        <div className="flex justify-between">
          <div className="flex">
            <div className="flex justify-center items-center">
              <div className="rounded-full w-10 h-10 bg-gray-700 flex font-semibold text-white items-center justify-center text-center">
                {employees != null ? employees : "—"}
              </div>
            </div>

            <div className="ml-2">
              <div className="text-lg font-semibold text-gray-700">
                {company || "—"}
              </div>
              <div className="text-gray-700 text-sm">
                {organizationWebsite || "—"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleEmployeesClick}
            className="w-48 h-10 border border-gray-300 text-sm bg-white text-gray-600 rounded-sm"
          >
            {employees != null ? `+${employees} employees found` : "Employees"}
          </button>
        </div>
      </div>

      <div className="border-t p-4 mt-3">
        <div className="text-sm font-semibold text-gray-700 mb-5">
          General Information
        </div>
        <div className="mb-5 flex">
          <div className="text-sm font-semibold text-gray-500">Industry</div>
          <div className="ml-8 text-gray-700">{industry || "—"}</div>
        </div>
        <div className="mb-5 flex">
          <div className="text-sm font-semibold text-gray-500">Keywords</div>
          <div className="ml-8 text-gray-700">{keywords || "—"}</div>
        </div>
      </div>
    </div>
  );
}
