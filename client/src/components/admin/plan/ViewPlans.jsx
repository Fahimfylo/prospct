import { useEffect, useState, useRef } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { RiExpandUpDownFill } from "react-icons/ri";
import { HiDotsVertical } from "react-icons/hi";
import { Link, useNavigate } from "react-router-dom";
import AdminComponent from "../AdminComponent";
import { TbPlayerTrackPrevFilled } from "react-icons/tb";
import { TbPlayerTrackNextFilled } from "react-icons/tb";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function ViewPlans() {
  const [plans, setplans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [limit2, setLimit] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [activeId, setActiveId] = useState(null);
  const navigate = useNavigate();
  const [selectedplan, setSelectedplan] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const dropdownRef = useRef(null);

  const fetchplanData = async (page = currentPage, limit = limit2) => {
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      setError("No token found, please log in.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${BASE_URL}/api/plans/`, {
        params: { page, limit },
        headers: { Authorization: `Bearer ${token}` },
      });

      setplans(response.data.plans);
      setTotalCount(response.data.totalCount);
      setTotalPages(response.data.totalPages);
    } catch (err) {
      console.error("Error fetching plan data:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "An error occurred while fetching plan data.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Handle Delete Functionality
  const handleDelete = async (e, id) => {
    e.stopPropagation();

    // 1. Added confirmation for better UX
    if (!window.confirm("Are you sure you want to delete this plan?")) return;

    const token = Cookies.get("adminAccessToken");

    try {
      // 2. Updated to use dynamic BASE_URL instead of hardcoded localhost
      await axios.delete(`${BASE_URL}/api/plans/delete/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      alert("Plan deleted successfully");

      // 3. Clear active dropdown and refresh data
      setActiveId(null);
      fetchplanData();
    } catch (error) {
      console.error("Error deleting plan:", error);
      alert(error.response?.data?.message || "Error deleting plan");
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage((prev) => prev + 1);
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) setCurrentPage((prev) => prev - 1);
  };

  const handleJumpToPage = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  const toggleDropdown = (id, event) => {
    event.stopPropagation();
    setActiveId(activeId === id ? null : id);
  };

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setActiveId(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    fetchplanData(currentPage, limit2);
  }, [currentPage]);

  const handleNavigateToUpdate = (plan, e) => {
    e.stopPropagation();
    navigate(`/admin/update-plan/${plan._id}`, { state: { plan } });
  };

  const handleRowClick = (plan) => {
    setSelectedplan(plan);
  };

  return (
    <AdminComponent>
      <div className="flex mb-5">
        <Link
          to="/admin/plans"
          className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3"
        >
          View All plan
        </Link>
        <Link
          to="/admin/plans/add"
          className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3 ml-2"
        >
          Add plan
        </Link>
      </div>

      {loading && <p className="text-gray-500">Loading plan data...</p>}
      {error && <div className="text-red-500 mb-4">{error}</div>}

      {!loading && !error && (
        <>
          {!selectedplan ? (
            <div className="overflow-x-auto w-full rounded-sm border">
              <table className="min-w-full bg-white dark:bg-transparent text-sm">
                <thead>
                  <tr className="bg-sky-500 dark:bg-gray-600 text-xs text-white">
                    <th className="py-2 px-4 text-start font-semibold">Name</th>
                    <th className="py-2 px-4 text-start font-semibold">
                      Monthly Price
                    </th>
                    <th className="py-2 px-4 text-start font-semibold">
                      Yearly Price
                    </th>
                    <th className="py-2 px-4 text-start font-semibold">
                      Duration
                    </th>
                    <th className="py-2 px-4 text-start font-semibold">
                      Status
                    </th>
                    <th className="py-2 px-4 text-start font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((plan) => (
                    <tr
                      key={plan._id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800 border-b cursor-pointer"
                      onClick={() => handleRowClick(plan)}
                    >
                      <td className="py-2 px-4">{plan.name}</td>
                      <td className="py-2 px-4">
                        ${plan.pricing?.monthly?.price}
                      </td>
                      <td className="py-2 px-4">
                        ${plan.pricing?.yearly?.price}
                      </td>
                      <td className="py-2 px-4">{plan.duration}</td>
                      <td className="py-2 px-4">{plan.status}</td>
                      <td className="py-2 px-4 relative">
                        <div
                          className="p-1 inline-block"
                          onClick={(e) => toggleDropdown(plan._id, e)}
                        >
                          <HiDotsVertical />
                        </div>

                        {activeId === plan._id && (
                          <div
                            className="absolute right-10 top-0 border shadow-md bg-white dark:bg-gray-700 z-50 rounded-md py-1"
                            ref={dropdownRef}
                            onClick={(e) => e.stopPropagation()} // Prevent closing when clicking inside
                          >
                            <div
                              className="text-green-600 py-1.5 px-6 hover:bg-gray-100 dark:hover:bg-gray-600 cursor-pointer font-semibold"
                              onClick={(e) => handleNavigateToUpdate(plan, e)}
                            >
                              Update
                            </div>
                            <div
                              className="text-red-600 py-1.5 px-6 hover:bg-gray-100 dark:hover:bg-gray-600 cursor-pointer font-semibold"
                              onClick={(e) => handleDelete(e, plan._id)}
                            >
                              Delete
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              <div className="pagination-controls mt-4 pb-4 w-full flex justify-center items-center">
                <button
                  onClick={handlePreviousPage}
                  disabled={currentPage === 1}
                  className="bg-gray-50 px-3 py-1.5 rounded-sm mr-2 shadow-sm border disabled:opacity-50"
                >
                  <TbPlayerTrackPrevFilled />
                </button>
                <input
                  type="number"
                  value={currentPage}
                  onChange={(e) => handleJumpToPage(Number(e.target.value))}
                  className="border px-2 py-1 w-12 text-center text-sm"
                  min="1"
                  max={totalPages}
                />
                <button
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages}
                  className="bg-gray-50 px-3 py-1.5 rounded-sm ml-2 shadow-sm border disabled:opacity-50"
                >
                  <TbPlayerTrackNextFilled />
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 p-4 border rounded bg-gray-50 dark:bg-gray-800">
              <button
                className="mb-4 py-1 px-3 bg-sky-500 text-sm text-white rounded-sm hover:bg-blue-600"
                onClick={() => setSelectedplan(null)}
              >
                Back to List
              </button>
              <h2 className="text-lg font-bold mb-2">{selectedplan.name}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                <p>
                  <strong>Description:</strong> {selectedplan.description}
                </p>
                <p>
                  <strong>Duration:</strong> {selectedplan.duration}
                </p>
                <p>
                  <strong>Monthly Price:</strong> $
                  {selectedplan.pricing?.monthly?.price}
                </p>
                <p>
                  <strong>Yearly Price:</strong> $
                  {selectedplan.pricing?.yearly?.price}
                </p>
                <p>
                  <strong>Status:</strong> {selectedplan.status}
                </p>
                <p>
                  <strong>Type:</strong> {selectedplan.type}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </AdminComponent>
  );
}
