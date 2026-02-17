import { useEffect, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { Link, useNavigate } from "react-router-dom";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function Subscription() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSubscription, setSelectedSubscription] = useState(null);
  const navigate = useNavigate();

  const fetchSubscriptions = async (page = currentPage, query = "") => {
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      setError("No token found, please log in.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${BASE_URL}/api/subscriptions`, {
        params: { page, searchQuery: query },
        headers: { Authorization: `Bearer ${token}` },
      });

      setSubscriptions(response.data.subscriptions);
      setTotalPages(response.data.totalPages);
      setError("");
    } catch (err) {
      console.error("Error fetching subscriptions:", err);
      setError(
        err.response?.data?.message || "An error occurred while fetching subscriptions."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (event) => {
    const query = event.target.value;
    setSearchTerm(query);
    fetchSubscriptions(1, query); // Reset to page 1 when searching
  };

  const handleRowClick = (subscription) => {
    setSelectedSubscription(subscription);
  };

  const handleDelete = async (id) => {
    const token = Cookies.get("adminAccessToken");

    try {
      await axios.delete(`${BASE_URL}/api/subscriptions/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      alert("Subscription deleted successfully.");
      fetchSubscriptions();
    } catch (err) {
      console.error("Error deleting subscription:", err);
      alert("Error deleting subscription.");
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, [currentPage]);

  const handlePreviousPage = () => {
    if (currentPage > 1) setCurrentPage((prevPage) => prevPage - 1);
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage((prevPage) => prevPage + 1);
  };

  const handleNavigateToUpdate = (subscription) => {
    navigate(`/admin/update-subscription/${subscription._id}`, { state: { subscription } });
  };

  return (
    <AdminComponent>

      <div className="flex mb-5">
      <Link
                to="/admin/subscriptions"
                className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3"
              >
                View subscriptions
              </Link>
              <Link
                to="/admin/subscriptions/add"
                className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3 ml-2"
              >
                Add subscription
              </Link>
        <input
          type="text"
          className="border px-4 py-[4px] text-sm ml-3"
          placeholder="Search Subscriptions"
          value={searchTerm}
          onChange={handleSearchChange}
        />
      </div>

      {loading && <p className="text-gray-500">Loading subscriptions...</p>}
      {error && <div className="text-red-500">{error}</div>}

      {!loading && !error && (
        <>
          {!selectedSubscription ? (
            <div className="overflow-x-auto w-full rounded-sm border">
              <table className="min-w-full bg-white dark:bg-transparent dark:border-white text-sm rounded-sm">
                <thead>
                  <tr className="bg-sky-500 dark:bg-gray-600 text-xs text-white">
                    
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">User</th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">Plan</th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">Status</th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">End date</th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">Cycle</th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map((subscription) => (
                    <tr
                      key={subscription._id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800"
                      onClick={() => handleRowClick(subscription)}
                    >
                      
                      <td className="py-2 px-4 border-b cursor-pointer">
                        {subscription.user?.firstName} {subscription.user?.lastName}
                      </td>
                      <td className="py-2 px-4 border-b cursor-pointer">{subscription.plan?.name || "N/A"}</td>
                      <td className="py-2 px-4 border-b cursor-pointer">
                        {subscription.status === "active" ? (
                          <span className="text-green-500">Active</span>
                        ) : (
                          <span className="text-red-500">Inactive</span>
                        )}
                      </td>
                      <td className="py-2 px-4 border-b cursor-pointer">
                        {new Date(subscription.endDate).toLocaleDateString()} 
                      </td>
                      <td className="py-2 px-4 border-b cursor-pointer">{subscription.billingCycle || "N/A"}</td>
                      <td className="py-2 px-4 border-b cursor-pointer">
                        <button
                          className="text-blue-500 mr-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleNavigateToUpdate(subscription);
                          }}
                        >
                          Update
                        </button>
                        <button
                          className="text-red-500"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(subscription._id);
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pagination-controls mt-4 w-full flex justify-center items-center">
                <button
                  onClick={handlePreviousPage}
                  disabled={currentPage === 1}
                  className="bg-gray-50 px-3 py-1.5 rounded-sm mr-2 shadow-md text-gray-800 border text-sm"
                >
                  Previous
                </button>
                <span className="mx-2 text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages}
                  className="bg-gray-50 px-3 py-1.5 rounded-sm ml-2 shadow-md text-gray-800 border text-sm"
                >
                  Next
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 p-4 border rounded bg-gray-50 dark:bg-gray-800">
              <button
                className="mb-4 py-1 px-3 bg-sky-500 text-sm text-white rounded-sm hover:bg-blue-600"
                onClick={() => setSelectedSubscription(null)}
              >
                Back to List
              </button>
              <h2 className="text-lg font-semibold mb-2">
                Details for {selectedSubscription.plan?.name || "N/A"}
              </h2>
              
              <p>
                <strong>User:</strong> {selectedSubscription.user?.firstName}{" "}
                {selectedSubscription.user?.lastName}
                <p>
                <strong>Plan:</strong> {selectedSubscription.plan?.name || "N/A"}
              </p>
              </p>
              <p>
                <strong>Start Date:</strong> {new Date(selectedSubscription.startDate).toLocaleDateString() || "N/A"}
              </p>
              <p>
                <strong>End Date:</strong> {new Date(selectedSubscription.endDate).toLocaleDateString() || "N/A"}
              </p>
              <p>
                <strong>Status:</strong> {selectedSubscription.status || "N/A"}
              </p>
              <p>
                <strong>Billing Cycle:</strong> {selectedSubscription.billingCycle || "N/A"}
              </p>
              <p>
                <strong>Created At:</strong>{" "}
                {new Date(selectedSubscription.createdAt).toLocaleString()}
              </p>
            </div>
          )}
        </>
      )}
    </AdminComponent>
  );
}
