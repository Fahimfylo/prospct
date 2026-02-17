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
  const [currentPage, setCurrentPage] = useState(1); // Current page state
  const [totalPages, setTotalPages] = useState(0); // Total number of pages
  const [activeId, setActiveId] = useState(null); // State to track active plan
  const navigate = useNavigate();
  const [selectedplan, setSelectedplan] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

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
      console.error("Error response:", err.response);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "An error occurred while fetching plan data."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage((prevPage) => prevPage + 1);
    }
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prevPage) => prevPage - 1);
    }
  };

  const handleJumpToPage = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  const dropdownRef = useRef(null);
  const toggleDropdown = (id, event) => {
    event.stopPropagation(); // Stops the click event from bubbling up
    setActiveId(activeId === id ? null : id); // Toggle dropdown state
  };

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setActiveId(null);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const handleSearch = async (searchQuery) => {
    if (!searchQuery.trim()) {
      // Fetch all plans if search query is empty
      fetchplanData();
      return;
    }

    try {
      setLoading(true);
      const token = Cookies.get("adminAccessToken");

      // Correct the endpoint to use 'searchQuery' parameter correctly in the URL
      const response = await axios.get(
        `http://localhost:5000/api/plans/search?searchQuery=${encodeURIComponent(
          searchQuery
        )}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setplans(response.data.plans); // Assuming your backend returns an array of plans
      setError(""); // Clear any previous error messages
    } catch (err) {
      console.error("Error searching plans:", err);
      setError(
        err.response?.data?.message ||
          "An error occurred while searching for plans."
      );
      // Fetch all plans again in case of an error
      fetchplanData();
    } finally {
      setLoading(false);
    }
  };



  useEffect(() => {
    // Fetch data when the component is first mounted and whenever currentPage changes
    fetchplanData(currentPage, limit2, searchTerm);
  }, [currentPage]);

  const handleNavigateToUpdate = (plan, e) => {
    e.stopPropagation();
    navigate(`/admin/update-plan/${plan._id}`, { state: { plan } }); // Navigate with plan state
  };

  const handleRowClick = (plan) => {
    setSelectedplan(plan);
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    const token = Cookies.get("adminAccessToken"); // Get token from cookies

    try {
      // Send DELETE request to the backend to delete the plan
      await axios.delete(`http://localhost:5000/api/plans/delete/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // Optionally, you can refresh the list after deleting
      alert("plan deleted successfully");

      fetchplanData();

      // You can re-fetch the plan list or navigate away
      // Example: navigate("/view-plans");
      // Or call a method to re-fetch data here (e.g., fetching plans again)
    } catch (error) {
      console.error("Error deleting plan:", error);
      alert("Error deleting plan");
    }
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
      {error && <div className="text-red-500">{error}</div>}
      {!loading && !error && (
        <>
          {!selectedplan ? (
            <div className="overflow-x-auto w-full rounded-sm border">
              <table className="min-w-full bg-white dark:bg-transparent dark:border-white text-sm rounded-sm">
                <thead>
                  <tr className="bg-sky-500 dark:bg-gray-600 text-xs text-white">
  
                    <th className="py-1.5 w-36 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Name</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Monthly Price</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Yearly Price</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Duration</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>

                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Status</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>

                    <th className="sticky-col py-1.5 px-4 border-y border-gray-300 text-start font-semibold"></th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((plan) => (
                    <tr
                      key={plan._id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800"
                      onClick={() => handleRowClick(plan)}
                    >

                      <td className="py-2 cursor-pointer px-4 border-b">
                         {plan.name}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                      ${plan.pricing.monthly.price}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                      ${plan.pricing.yearly.price}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                      {plan.duration}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                      {plan.status}
                      </td>
                      

                      <td className=" py-2 cursor-pointer px-4 border-b">
                        <div
                          className="relative cursor-pointer flex "
                          onClick={(event) => toggleDropdown(plan._id, event)}
                        >
                          <HiDotsVertical />
                        </div>

                        {activeId === plan._id && (
                          <div className="action-div border font-semibold absolute shadow-md right-10 bg-gray-50 z-20 mt-1"
                                                        ref={dropdownRef}>
                            <div
                              className="text-green-700 py-1.5 px-6 hover:bg-gray-100 cursor-pointer"

                              onClick={(e) => handleNavigateToUpdate(plan, e)}
                            >
                              Update
                            </div>
                            <div
                              className="text-red-700 py-1.5 px-6 hover:bg-gray-100 cursor-pointer"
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

              <div className="pagination-controls mt-4 w-full flex justify-center items-center ">
                {/* <span className="mr-2  text-sm">
              Page <span className="text-sky-800">{currentPage}</span> of {totalPages}
            </span> */}

                <button
                  onClick={handlePreviousPage}
                  disabled={currentPage === 1}
                  className="bg-gray-50 px-3 py-1.5 rounded-sm mr-2 shadow-md text-gray-800 border text-sm"
                >
                  <TbPlayerTrackPrevFilled />
                </button>

                <input
                  type="number"
                  value={currentPage}
                  onChange={(e) => handleJumpToPage(Number(e.target.value))}
                  className="border px-2 py-[3px] w-12  text-sm"
                  min="1"
                  max={totalPages}
                />

                <button
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages}
                  className="bg-gray-50 px-3 py-1.5 rounded-sm ml-2 shadow-md text-gray-800 border text-sm"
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
              <h2 className="text-lg font-semibold">{selectedplan.name}</h2>
              <p><strong>Description:</strong> {selectedplan.description}</p>
              <p><strong>Duration:</strong> {selectedplan.duration}</p>
              <p><strong>Monthly Price:</strong> ${selectedplan.pricing.monthly.price}</p>
              <p><strong>Yearly Price:</strong> ${selectedplan.pricing.yearly.price}</p>
              <p><strong>Email Credits:</strong> {selectedplan.features.emailCredits.max}</p>
              <p><strong>Phone Credits:</strong> {selectedplan.features.phoneCredits.max}</p>
              <p><strong>Verification Credits:</strong> {selectedplan.features.verificationCredits.max}</p>
              <p><strong>API Access:</strong> {selectedplan.features.apiAccess ? "Yes" : "No"}</p>
              <p><strong>Priority Support:</strong> {selectedplan.features.prioritySupport ? "Yes" : "No"}</p>
              <p><strong>Status:</strong> {selectedplan.status}</p>
              <p><strong>Recomendation:</strong> {selectedplan.recommended ? 'Recomended' : 'Not Recomended'}</p>
              <p><strong>Type:</strong> {selectedplan.type}</p>
            </div>
          )}
        </>
      )}
    </AdminComponent>
  );
}
