import { useEffect, useState, useRef } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { RiExpandUpDownFill } from "react-icons/ri";
import { HiDotsVertical } from "react-icons/hi";
import { Link, useNavigate } from "react-router-dom";
import AdminComponent from "../AdminComponent";
import { TbPlayerTrackPrevFilled } from "react-icons/tb";
import { TbPlayerTrackNextFilled } from "react-icons/tb";
import API_CONFIG from "../../../utils/apiConstant.js";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function ViewUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [limit2, setLimit] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1); // Current page state
  const [totalPages, setTotalPages] = useState(0); // Total number of pages
  const [activeId, setActiveId] = useState(null); // State to track active user
  const navigate = useNavigate();
  const [selectedUser, setSelectedUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchUserData = async (page = currentPage, limit = limit2) => {
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      setError("No token found, please log in.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${BASE_URL}/api/users/`, {
        params: { page, limit },
        headers: { Authorization: `Bearer ${token}` },
      });

      setUsers(response.data.users);
      setTotalCount(response.data.totalCount);
      setTotalPages(response.data.totalPages);
    } catch (err) {
      console.error("Error fetching user data:", err);
      console.error("Error response:", err.response);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "An error occurred while fetching user data."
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
      // Fetch all users if search query is empty
      fetchUserData();
      return;
    }

    try {
      setLoading(true);
      const token = Cookies.get("adminAccessToken");

      // Correct the endpoint to use 'searchQuery' parameter correctly in the URL
      const response = await axios.get(
        `${BASE_URL}/api/users/search?searchQuery=${encodeURIComponent(
          searchQuery
        )}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setUsers(response.data.users); // Assuming your backend returns an array of users
      setError(""); // Clear any previous error messages
    } catch (err) {
      console.error("Error searching users:", err);
      setError(
        err.response?.data?.message ||
          "An error occurred while searching for users."
      );
      // Fetch all users again in case of an error
      fetchUserData();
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
    fetchUserData(currentPage, limit2, searchTerm);
  }, [currentPage]);

  const handleNavigateToUpdate = (user, e) => {
    e.stopPropagation();
    navigate(`/admin/update-user/${user._id}`, { state: { user } }); // Navigate with user state
  };

  const handleRowClick = (user) => {
    setSelectedUser(user);
  };

  const handleDelete = async (e, id) => {

    e.stopPropagation();

    // return;
    const token = Cookies.get("adminAccessToken"); // Get token from cookies

    try {
      // Send DELETE request to the backend to delete the user
      await axios.delete(`${BASE_URL}/api/users/delete/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // Optionally, you can refresh the list after deleting
      alert("User deleted successfully");

      fetchUserData();

      // You can re-fetch the user list or navigate away
      // Example: navigate("/view-users");
      // Or call a method to re-fetch data here (e.g., fetching users again)
    } catch (error) {
      console.error("Error deleting user:", error);
      alert("Error deleting user");
    }
  };

  return (
    <AdminComponent>
      <div className="flex mb-5">
        <Link
          to="/admin/users"
          className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3"
        >
          View All User
        </Link>
        <Link
          to="/admin/users/add"
          className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3 ml-2"
        >
          Add User
        </Link>

        <input
          type="text"
          className="border px-4 py-[4px] text-sm ml-3"
          placeholder="Search here"
          value={searchTerm}
          onChange={handleSearchChange}
        />
      </div>
      {loading && <p className="text-gray-500">Loading user data...</p>}
      {error && <div className="text-red-500">{error}</div>}
      {!loading && !error && (
        <>
          {!selectedUser ? (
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
                        <span>Email</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Mobile</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Plan</span>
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
                  {users.map((user) => (
                    <tr
                      key={user._id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800"
                      onClick={() => handleRowClick(user)}
                    >

                      <td className="py-2 cursor-pointer px-4 border-b">
                        {user.firstName} {user.lastName}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                        {user.email}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                        {user.mobile}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                        {user.plan ? user.plan.name : "No Plan"}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                        {user.subscription
                          ? user.subscription.billingCycle
                          : "Not Set"}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                        {user.isBlocked ? (
                          <div className="text-red-500">Blocked</div>
                        ) : (
                          <div className="text-green-500">Unblocked</div>
                        )}
                      </td>

                      <td className=" py-2 cursor-pointer px-4 border-b">
                        <div
                          className="relative cursor-pointer flex "
                          onClick={(event) => toggleDropdown(user._id, event)}
                        >
                          <HiDotsVertical />
                        </div>

                        {activeId === user._id && (
                          <div className="action-div border font-semibold absolute shadow-md right-10 bg-gray-50 z-20 mt-1"
                          ref={dropdownRef}>
                            <div
                              className="text-green-700 py-1.5 px-6 hover:bg-gray-100 cursor-pointer"
                              
                              onClick={(e) => handleNavigateToUpdate(user , e )}
                            >
                              Update
                            </div>
                            <div
                              className="text-red-700 py-1.5 px-6 hover:bg-gray-100 cursor-pointer"
                              onClick={(e) => handleDelete(e, user._id)}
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
                onClick={() => setSelectedUser(null)}
              >
                Back to List
              </button>
              <h2 className="text-lg font-semibold mb-2">
                Detailed Information for {selectedUser.firstName}{" "}
                {selectedUser.lastName}
              </h2>
              <p>
                <strong>Email:</strong> {selectedUser.email}
              </p>
              <p>
                <strong>Company:</strong> {selectedUser.company || "N/A"}
              </p>
              <p>
                <strong>First Name:</strong> {selectedUser.firstName}
              </p>
              <p>
                <strong>Last Name:</strong> {selectedUser.lastName}
              </p>
              <p>
                <strong>Mobile:</strong> {selectedUser.mobile || "N/A"}
              </p>
              <p>
                <strong>Country Code:</strong>{" "}
                {selectedUser.countryCode || "N/A"}
              </p>
              <p>
                <strong>Google ID:</strong> {selectedUser.googleId || "N/A"}
              </p>
              <p>
                <strong>Telegram ID:</strong> {selectedUser.telegramId || "N/A"}
              </p>
              <p>
                <strong>LinkedIn ID:</strong> {selectedUser.linkedInId || "N/A"}
              </p>
              <p>
                <strong>Profile Picture:</strong>{" "}
                {selectedUser.profilePicture ? (
                  <img
                    src={selectedUser.profilePicture}
                    alt="Profile"
                    style={{
                      width: "100px",
                      height: "100px",
                      borderRadius: "50%",
                    }}
                  />
                ) : (
                  "N/A"
                )}
              </p>
              <p>
                <strong>Email Credits (Current):</strong>{" "}
                {selectedUser.credits?.emailCredits?.current}
              </p>
              <p>
                <strong>Email Credits (Max):</strong>{" "}
                {selectedUser.credits?.emailCredits?.max}
              </p>
              <p>
                <strong>Phone Credits (Current):</strong>{" "}
                {selectedUser.credits?.phoneCredits?.current}
              </p>
              <p>
                <strong>Phone Credits (Max):</strong>{" "}
                {selectedUser.credits?.phoneCredits?.max}
              </p>
              <p>
                <strong>Verification Credits (Current):</strong>{" "}
                {selectedUser.credits?.verificationCredits?.current}
              </p>
              <p>
                <strong>Verification Credits (Max):</strong>{" "}
                {selectedUser.credits?.verificationCredits?.max}
              </p>
              <p>
                <strong>Export Credits (Current):</strong>{" "}
                {selectedUser.credits?.exportCredits?.current || "N/A"}
              </p>
              <p>
                <strong>Export Credits (Max):</strong>{" "}
                {selectedUser.credits?.exportCredits?.max}
              </p>
              <p>
                <strong>Plan:</strong> {selectedUser.plan?.name || "N/A"}
              </p>
              <p>
                <strong>Subscription status:</strong>{" "}
                {selectedUser.subscription?.status || "N/A"}
              </p>
              <p>
                <strong>Subscription status:</strong>{" "}
                {selectedUser.subscription?.billingCycle || "N/A"}
              </p>
              <p>
                <strong>Subscription Created At:</strong>{" "}
                {new Date(
                  selectedUser.subscription?.createdAt
                ).toLocaleString()}
              </p>
              {/* <p><strong>Token:</strong> {selectedUser.token || "N/A"}</p> */}
              <p>
                <strong>Role:</strong> {selectedUser.role}
              </p>
              <p>
                <strong>Is Blocked:</strong>{" "}
                {selectedUser.isBlocked ? "Yes" : "No"}
              </p>
              <p>
                <strong>Created At:</strong>{" "}
                {new Date(selectedUser.createdAt).toLocaleString()}
              </p>
            </div>
          )}
        </>
      )}
    </AdminComponent>
  );
}
