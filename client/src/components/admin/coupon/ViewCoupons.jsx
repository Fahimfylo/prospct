import { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import { RiSearchLine, RiAddLine, RiArrowLeftLine } from "react-icons/ri";
import { HiDotsVertical } from "react-icons/hi";
import { TbPlayerTrackPrevFilled, TbPlayerTrackNextFilled } from "react-icons/tb";
import { Link, useNavigate } from "react-router-dom";
import AdminComponent from "../AdminComponent";
import EmptyState from "../EmptyState";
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

  const fetchcouponData = useCallback(async (page = 1, query = "") => {
    setLoading(true);
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      setError("Session expired. Please log in.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${BASE_URL}/api/coupons/`, {
        params: { page, searchQuery: query },
        headers: { Authorization: `Bearer ${token}` },
      });

      setcoupons(response.data.coupons || []);
      setTotalCount(response.data.totalCount || 0);
      setTotalPages(response.data.totalPages || 1);
      setError("");
    } catch (err) {
      console.error("Error fetching coupon data:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "An error occurred while fetching coupon data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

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
    setSearchTerm(event.target.value);
    setCurrentPage(1);
  };

  useEffect(() => {
    fetchcouponData(currentPage, searchTerm);
  }, [fetchcouponData, currentPage, searchTerm]);

  const handleNavigateToUpdate = (e, coupon) => {
    e.stopPropagation();
    navigate(`/admin/update-coupon/${coupon._id}`, { state: { coupon } }); // Navigate with coupon state
  };

  const handleRowClick = (coupon) => {
    setSelectedcoupon(coupon);
  };

  const handleDelete = (e, id) => {
    e.stopPropagation();
    toast.info(
      <div className="p-1">
        <p className="text-md font-semibold text-white tracking-tight">
          Delete this coupon?
        </p>
        <div className="flex gap-2 justify-end mt-5">
          <button
            onClick={() => toast.dismiss()}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-600 bg-gray-200 hover:bg-slate-50 rounded-md transition-all"
          >
            Cancel
          </button>
          <button
            onClick={async () => {
              toast.dismiss();
              const token = Cookies.get("adminAccessToken");
              try {
                await axios.delete(`${BASE_URL}/api/coupons/delete/${id}`, {
                  headers: { Authorization: `Bearer ${token}` },
                });
                toast.success("Coupon deleted successfully!");
                setActiveId(null);
                fetchcouponData(currentPage, searchTerm);
              } catch (err) {
                toast.error(err?.response?.data?.message || "Delete failed.");
              }
            }}
            className="px-4 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-700 rounded-md shadow-sm transition-all active:scale-95"
          >
            Confirm
          </button>
        </div>
      </div>,
      { autoClose: false, icon: false }
    );
  };

  return (
    <AdminComponent>
      <div className="max-w-7xl mx-auto p-4 md:p-6">
        {/* Loading Overlay */}
        {loading && (
          <div className="fixed inset-0 flex items-center justify-center bg-white/80 backdrop-blur-sm z-40">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 mb-4">
                <div className="w-12 h-12 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin"></div>
              </div>
              <p className="text-gray-600 font-medium">Loading coupons...</p>
            </div>
          </div>
        )}

        {/* Header Area */}
        {!selectedcoupon && coupons.length > 0 && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 tracking-tight">Coupon Directory</h1>
            <p className="text-sm text-gray-500">Manage all active and inactive coupon codes</p>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
            <div className="flex-1 md:flex-none relative">
              <RiSearchLine className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                placeholder="Search coupons..."
                value={searchTerm}
                onChange={handleSearchChange}
                className="w-full md:w-64 pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none text-sm"
              />
            </div>
            <Link to="/admin/coupons/add" className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm whitespace-nowrap">
              <RiAddLine size={18} /> Add Coupon
            </Link>
          </div>
        </div>
        )}

        {!selectedcoupon ? (
          coupons.length > 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50 border-b border-gray-100">
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Code</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Discount</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Valid Until</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Usage Limit</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Times Used</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {coupons.map((coupon) => (
                    <tr key={coupon._id} onClick={() => setSelectedcoupon(coupon)} className="hover:bg-sky-50/30 transition-colors cursor-pointer">
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">{coupon.code}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">${coupon.discountAmount}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{new Date(coupon.validUntil).toLocaleDateString()}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{coupon.usageLimit}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{coupon.timesUsed}</td>
                      <td className="px-6 py-4 text-right relative">
                        <button onClick={(e) => { e.stopPropagation(); setActiveId(activeId === coupon._id ? null : coupon._id); }} className="p-2 hover:bg-white rounded-full transition-colors">
                          <HiDotsVertical className="text-gray-400" />
                        </button>
                        {activeId === coupon._id && (
                          <div ref={dropdownRef} className="absolute right-6 top-10 w-32 bg-white border shadow-xl rounded-lg z-30 py-1">
                            <button onClick={(e) => { e.stopPropagation(); navigate(`/admin/update-coupon/${coupon._id}`, { state: { coupon } }); }} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-sky-50">Update</button>
                            <button onClick={(e) => handleDelete(e, coupon._id)} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50">Delete</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="px-6 py-4 bg-gray-50/50 flex items-center justify-between border-t">
              <span className="text-xs text-gray-500">Page {currentPage} of {totalPages}</span>
              <div className="flex gap-2">
                <button onClick={handlePreviousPage} disabled={currentPage === 1} className="p-2 rounded border bg-white disabled:opacity-30"><TbPlayerTrackPrevFilled size={12} /></button>
                <button onClick={handleNextPage} disabled={currentPage === totalPages} className="p-2 rounded border bg-white disabled:opacity-30"><TbPlayerTrackNextFilled size={12} /></button>
              </div>
            </div>
          </div>
          ) : (
            <EmptyState
              icon={RiAddLine}
              title="No Coupons Found"
              subtitle="Start by creating your first coupon to offer discounts to your users."
              actionLabel="Add Coupon"
              actionPath="/admin/coupons/add"
              iconColor="text-orange-300"
              size="sm"
            />
          )
        ) : (
          /* Detailed Coupon View */
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-6 border-b flex items-center justify-between bg-gray-50/50">
              <button onClick={() => setSelectedcoupon(null)} className="flex items-center gap-2 text-gray-500 hover:text-sky-600 transition-colors text-sm font-medium">
                <RiArrowLeftLine /> Back to Directory
              </button>
            </div>

            <div className="p-8 grid md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Code</label>
                  <p className="text-sm font-medium text-gray-900">{selectedcoupon.code}</p>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Discount Amount</label>
                  <p className="text-sm font-medium text-gray-900">${selectedcoupon.discountAmount}</p>
                </div>
              </div>
              <div className="space-y-6">
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Valid Until</label>
                  <p className="text-sm font-medium text-gray-900">{new Date(selectedcoupon.validUntil).toLocaleDateString()}</p>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Times Used</label>
                  <p className="text-sm font-medium text-gray-900">{selectedcoupon.timesUsed} / {selectedcoupon.usageLimit}</p>
                </div>
              </div>
            </div>

            <div className="p-8 border-t flex gap-4">
              <button onClick={(e) => { e.stopPropagation(); navigate(`/admin/update-coupon/${selectedcoupon._id}`, { state: { coupon: selectedcoupon } }); }} className="flex-1 bg-sky-600 text-white py-2.5 rounded-lg font-semibold hover:bg-sky-700 transition-shadow shadow-md">Update Coupon</button>
              <button onClick={(e) => { handleDelete(e, selectedcoupon._id); setSelectedcoupon(null); }} className="px-6 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium">Delete</button>
            </div>
          </div>
        )}
      </div>
    </AdminComponent>
  );
}
