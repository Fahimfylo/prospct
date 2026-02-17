import { useEffect, useState, useRef } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { HiDotsVertical } from "react-icons/hi";
import { Link, useNavigate } from "react-router-dom";
import AdminComponent from "../AdminComponent";
import { TbPlayerTrackPrevFilled } from "react-icons/tb";
import { TbPlayerTrackNextFilled } from "react-icons/tb";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function ViewTransactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [limit2, setLimit] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1); // Current page state
  const [totalPages, setTotalPages] = useState(0); // Total number of pages
  const [activeId, setActiveId] = useState(null); // State to track active transaction
  const navigate = useNavigate();
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchTransactionData = async (page = currentPage, limit = limit2) => {
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      setError("No token found, please log in.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${BASE_URL}/api/transactions/`, {
        params: { page, limit },
        headers: { Authorization: `Bearer ${token}` },
      });

      setTransactions(response.data.transactions);
      setTotalCount(response.data.totalCount);
      setTotalPages(response.data.totalPages);
    } catch (err) {
      console.error("Error fetching transaction data:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "An error occurred while fetching transaction data.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleNavigateToUpdate = (transaction, e) => {
    e.stopPropagation();
    navigate(`/admin/update-transaction/${transaction._id}`, {
      state: { transaction },
    }); // Navigate with user state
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

  const handleSearch = async (searchQuery, page = 1, limit = 10) => {
    if (!searchQuery.trim()) {
      fetchTransactionData();
      return;
    }

    try {
      setLoading(true);
      const token = Cookies.get("adminAccessToken");

      const response = await axios.get(
        `${BASE_URL}/api/transactions/find/search?searchQuery=${encodeURIComponent(searchQuery)}&page=${page}&limit=${limit}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      setTransactions(response.data.transactions); // Update transactions with search results
      setTotalCount(response.data.totalCount); // Update total count for pagination
      setTotalPages(response.data.totalPages); // Update total pages
      setCurrentPage(response.data.currentPage); // Update current page
      setError(""); // Clear previous errors
    } catch (err) {
      console.error("Error searching transactions:", err);
      setError(
        err.response?.data?.message ||
          "An error occurred while searching for transactions.",
      );
      fetchTransactionData(); // Fallback to fetching all transactions
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (event) => {
    const query = event.target.value;
    setSearchTerm(query);
    handleSearch(query); // Perform search as the user types
  };

  useEffect(() => {
    // Fetch data when the component is first mounted and whenever currentPage changes
    fetchTransactionData(currentPage, limit2, searchTerm);
  }, [currentPage]);

  const handleRowClick = (transaction) => {
    setSelectedTransaction(transaction);
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();

    const token = Cookies.get("adminAccessToken");

    try {
      // Send DELETE request to the backend to delete the transaction
      await axios.delete(`${BASE_URL}/api/transactions/delete/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      alert("Transaction deleted successfully");
      fetchTransactionData();
    } catch (error) {
      console.error("Error deleting transaction:", error);
      alert("Error deleting transaction");
    }
  };

  return (
    <AdminComponent>
      <div className="flex mb-5">
        <Link
          to="/admin/transactions"
          className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3"
        >
          View Transactions
        </Link>
        <Link
          to="/admin/transactions/add"
          className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3 ml-2"
        >
          Add Transaction
        </Link>
        <input
          type="text"
          className="border px-4 py-[4px] text-sm ml-3"
          placeholder="Search here"
          value={searchTerm}
          onChange={handleSearchChange}
        />
      </div>
      {loading && <p className="text-gray-500">Loading transaction data...</p>}
      {error && <div className="text-red-500">{error}</div>}
      {!loading && !error && (
        <>
          {!selectedTransaction ? (
            <div className="overflow-x-auto w-full rounded-sm border">
              <table className="min-w-full bg-white dark:bg-transparent dark:border-white text-sm rounded-sm">
                <thead>
                  <tr className="bg-sky-500 dark:bg-gray-600 text-xs text-white">
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      User
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      Type
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      Status
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      Total Amount
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      Payment Gateway
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold"></th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr
                      key={transaction._id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800"
                      onClick={() => handleRowClick(transaction)}
                    >
                      <td className="py-2 px-4 border-b">
                        {transaction.userId
                          ? `${transaction.userId.firstName} ${transaction.userId.lastName}`
                          : "Unknown User"}
                      </td>
                      <td className="py-2 px-4 border-b cursor-pointer">
                        {transaction.type}
                      </td>
                      <td className="py-2 px-4 border-b cursor-pointer">
                        {transaction.status}
                      </td>
                      <td className="py-2 px-4 border-b cursor-pointer">
                        ${transaction.totalAmount}
                      </td>
                      <td className="py-2 px-4 border-b cursor-pointer">
                        {transaction.paymentGateway.name}
                      </td>
                      <td className="py-2 px-4 border-b cursor-pointer">
                        <div
                          className="relative cursor-pointer flex"
                          onClick={(event) =>
                            toggleDropdown(transaction._id, event)
                          }
                        >
                          <HiDotsVertical />
                        </div>

                        {activeId === transaction._id && (
                          <div
                            className="action-div border font-semibold absolute shadow-md right-10 bg-gray-50 z-20 mt-1"
                            ref={dropdownRef}
                          >
                            <div
                              className="text-green-700 py-1.5 px-6 hover:bg-gray-100 cursor-pointer"
                              onClick={(e) =>
                                handleNavigateToUpdate(transaction, e)
                              }
                            >
                              Update
                            </div>
                            <div
                              className="text-red-700 py-1.5 px-6 hover:bg-gray-100 cursor-pointer"
                              onClick={(e) => handleDelete(e, transaction._id)}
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
                  className="border px-2 py-[3px] w-12 text-sm"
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
                onClick={() => setSelectedTransaction(null)}
              >
                Back to List
              </button>
              <h2 className="text-lg font-semibold mb-2">
                Detailed Information for Transaction ID:{" "}
                {selectedTransaction._id}
              </h2>
              <p>
                <strong>User:</strong>{" "}
                {selectedTransaction.userId
                  ? `${selectedTransaction.userId.firstName} ${selectedTransaction.userId.lastName}`
                  : "Unknown User"}
              </p>
              <p>
                <strong>Type:</strong> {selectedTransaction.type}
              </p>
              <p>
                <strong>Status:</strong> {selectedTransaction.status}
              </p>
              <p>
                <strong>Total Amount:</strong> $
                {selectedTransaction.totalAmount}
              </p>
              <p>
                <strong>Payment Gateway:</strong>{" "}
                {selectedTransaction.paymentGateway.name}
              </p>

              <h3 className="mt-4 font-semibold">Items:</h3>
              {selectedTransaction.items.map((item, index) => (
                <div key={index} className="mt-2">
                  {item.plan ? (
                    <>
                      <p>
                        <strong>Plan Name:</strong> {item.plan.name}
                      </p>
                      <p>
                        <strong>Plan Price:</strong> ${item.plan.price}
                      </p>
                      <p>
                        <strong>Billing Cycle:</strong> {item.plan.billingCycle}
                      </p>
                      <p>
                        <strong>Quantity:</strong> {item.quantity}
                      </p>
                    </>
                  ) : null}

                  {item.credit ? (
                    <>
                      <p>
                        <strong>Credit Name:</strong> {item.credit.name}
                      </p>
                      <p>
                        <strong>Credit Quantity:</strong> {item.credit.quantity}
                      </p>
                      <p>
                        <strong>Package Price:</strong> $
                        {item.credit.packagePrice}
                      </p>
                    </>
                  ) : null}
                </div>
              ))}

              <p className="mt-4">
                <strong>Created At:</strong>{" "}
                {new Date(selectedTransaction.createdAt).toLocaleString()}
              </p>
            </div>
          )}
        </>
      )}
    </AdminComponent>
  );
}
