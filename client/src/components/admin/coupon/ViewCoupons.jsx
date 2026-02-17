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

export default function ViewCoupons() {
  const [coupons, setcoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [limit2, setLimit] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1); // Current page state
  const [totalPages, setTotalPages] = useState(0); // Total number of pages
  const [activeId, setActiveId] = useState(null); // State to track active coupon
  const navigate = useNavigate();
  const [selectedcoupon, setSelectedcoupon] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchcouponData = async (page = currentPage, limit = limit2) => {
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      setError("No token found, please log in.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${BASE_URL}/api/coupons/`, {
        params: { page, limit },
        headers: { Authorization: `Bearer ${token}` },
      });

      setcoupons(response.data.coupons);
      setTotalCount(response.data.totalCount);
      setTotalPages(response.data.totalPages);
    } catch (err) {
      console.error("Error fetching coupon data:", err);
      console.error("Error response:", err.response);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "An error occurred while fetching coupon data."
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
      // Fetch all coupons if search query is empty
      fetchcouponData();
      return;
    }

    try {
      setLoading(true);
      const token = Cookies.get("adminAccessToken");

      // Correct the endpoint to use 'searchQuery' parameter correctly in the URL
      const response = await axios.get(
        `http://localhost:5000/api/coupons/search?searchQuery=${encodeURIComponent(
          searchQuery
        )}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setcoupons(response.data.coupons); // Assuming your backend returns an array of coupons
      setError(""); // Clear any previous error messages
    } catch (err) {
      console.error("Error searching coupons:", err);
      setError(
        err.response?.data?.message ||
          "An error occurred while searching for coupons."
      );
      // Fetch all coupons again in case of an error
      fetchcouponData();
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (event) => {
    const query = event.target.value;
    setSearchTerm(query);
    handleSearch(query); // Perform search as the coupon types
  };

  useEffect(() => {
    // Fetch data when the component is first mounted and whenever currentPage changes
    fetchcouponData(currentPage, limit2, searchTerm);
  }, [currentPage]);

  const handleNavigateToUpdate = (e, coupon) => {
    e.stopPropagation();
    navigate(`/admin/update-coupon/${coupon._id}`, { state: { coupon } }); // Navigate with coupon state
  };

  const handleRowClick = (coupon) => {
    setSelectedcoupon(coupon);
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    const token = Cookies.get("adminAccessToken"); // Get token from cookies

    try {
      // Send DELETE request to the backend to delete the coupon
      await axios.delete(`http://localhost:5000/api/coupons/delete/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // Optionally, you can refresh the list after deleting
      alert("coupon deleted successfully");

      fetchcouponData();

      // You can re-fetch the coupon list or navigate away
      // Example: navigate("/view-coupons");
      // Or call a method to re-fetch data here (e.g., fetching coupons again)
    } catch (error) {
      console.error("Error deleting coupon:", error);
      alert("Error deleting coupon");
    }
  };

  return (
    <AdminComponent>
      <div className="flex mb-5">
        <Link
          to="/admin/coupons"
          className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3"
        >
          View All coupon
        </Link>
        <Link
          to="/admin/coupons/add"
          className="bg-sky-500 text-white rounded-sm text-sm py-1.5 px-3 ml-2"
        >
          Add coupon
        </Link>

        <input
          type="text"
          className="border px-4 py-[4px] text-sm ml-3"
          placeholder="Search here"
          value={searchTerm}
          onChange={handleSearchChange}
        />
      </div>
      {loading && <p className="text-gray-500">Loading coupon data...</p>}
      {error && <div className="text-red-500">{error}</div>}
      {!loading && !error && (
        <>
          {!selectedcoupon ? (
            <div className="overflow-x-auto w-full rounded-sm border">
              <table className="min-w-full bg-white dark:bg-transparent dark:border-white text-sm rounded-sm">
                <thead>
                  <tr className="bg-sky-500 dark:bg-gray-600 text-xs text-white">

                    <th className="py-1.5 w-36 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Code</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Discount Amount</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Valid Until</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>
                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Usage Limit</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>

                    <th className="py-1.5 px-4 border-y border-gray-300 text-start font-semibold">
                      <div className="flex items-center">
                        <span>Times Used</span>
                        <RiExpandUpDownFill className="ml-1.5" />
                      </div>
                    </th>

                    <th className="sticky-col py-1.5 px-4 border-y border-gray-300 text-start font-semibold"></th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((coupon) => (
                    <tr
                      key={coupon._id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800"
                      onClick={() => handleRowClick(coupon)}
                    >

                      <td className="py-2 cursor-pointer px-4 border-b">
                      {coupon.code}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                      {coupon.discountAmount}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                      {new Date(coupon.validUntil).toLocaleString()}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                      {coupon.usageLimit}
                      </td>
                      <td className="py-2 cursor-pointer px-4 border-b">
                      {coupon.timesUsed}
                      </td>


                      <td className=" py-2 cursor-pointer px-4 border-b">
                        <div
                          className="relative cursor-pointer flex "
                          onClick={(event) => toggleDropdown(coupon._id, event)}
                        >
                          <HiDotsVertical />
                        </div>

                        {activeId === coupon._id && (
                          <div className="action-div border font-semibold absolute shadow-md right-10 bg-gray-50 z-20 mt-1"
                          ref={dropdownRef}>
                            <div
                              className="text-green-700 py-1.5 px-6 hover:bg-gray-100 cursor-pointer"
                              onClick={(e) => handleNavigateToUpdate(e, coupon)}
                            >
                              Update
                            </div>
                            <div
                              className="text-red-700 py-1.5 px-6 hover:bg-gray-100 cursor-pointer"
                              onClick={(e) => handleDelete(e, coupon._id)}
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
                onClick={() => setSelectedcoupon(null)}
              >
                Back to List
              </button>
              <h2 className="text-lg font-semibold mb-2">
                Detailed Information for Coupon {selectedcoupon.code}
              </h2>
              <p><strong>Code:</strong> {selectedcoupon.code}</p>
              <p><strong>Discount Amount:</strong> {selectedcoupon.discountAmount}</p>
              <p><strong>Discount Percentage:</strong> {selectedcoupon.discountPercentage}</p>
              <p><strong>Valid Until:</strong> {new Date(selectedcoupon.validUntil).toLocaleString()}</p>
              <p><strong>Usage Limit:</strong> {selectedcoupon.usageLimit}</p>
              <p><strong>Times Used:</strong> {selectedcoupon.timesUsed}</p>
            </div>
          )}
        </>
      )}
    </AdminComponent>
  );
}
