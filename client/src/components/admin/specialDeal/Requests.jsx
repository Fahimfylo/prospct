import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import { RiSearchLine, RiArrowLeftLine, RiCheckLine, RiCloseLine } from "react-icons/ri";
import { TbPlayerTrackPrevFilled, TbPlayerTrackNextFilled } from "react-icons/tb";
import { useNavigate } from "react-router-dom";
import AdminComponent from "../AdminComponent";
import EmptyState from "../EmptyState";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function Requests() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchRequests = useCallback(async (page = 1) => {
    setLoading(true);
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      setError("Session expired. Please log in.");
      setLoading(false);
      return;
    }
    try {
      const response = await axios.get(`${BASE_URL}/api/special-deals/requests/pending`, {
        params: { page, limit: 20 },
        headers: { Authorization: `Bearer ${token}` },
      });
      setRequests(response.data.requests || []);
      setTotalCount(response.data.totalCount || 0);
      setTotalPages(response.data.totalPages || 1);
      setError("");
    } catch (err) {
      console.error("Error fetching requests:", err);
      setError("Failed to load requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests(currentPage);
  }, [currentPage, fetchRequests]);

  const handleApprove = async (id) => {
    const token = Cookies.get("adminAccessToken");
    try {
      await axios.post(`${BASE_URL}/api/special-deals/requests/approve/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Request approved, credits granted.");
      fetchRequests(currentPage);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Approve failed.");
    }
  };

  const handleReject = async (id) => {
    const token = Cookies.get("adminAccessToken");
    try {
      await axios.post(`${BASE_URL}/api/special-deals/requests/reject/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Request rejected.");
      fetchRequests(currentPage);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Reject failed.");
    }
  };

  const filtered = requests.filter((r) =>
    !searchTerm.trim() ||
    r.userId?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.userId?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.userId?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <AdminComponent>
        <div className="fixed inset-0 flex items-center justify-center bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm z-40">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 mb-4">
              <div className="w-12 h-12 border-4 border-sky-200 dark:border-sky-800 border-t-sky-600 rounded-full animate-spin"></div>
            </div>
            <p className="text-gray-600 dark:text-gray-300 font-medium">Loading requests...</p>
          </div>
        </div>
      </AdminComponent>
    );
  }

  return (
    <AdminComponent>
      <div className="max-w-7xl mx-auto p-4 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-sky-600 dark:text-sky-400 font-medium hover:underline mb-2">
              <RiArrowLeftLine /> Back
            </button>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100 tracking-tight">Redemption Requests</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Pending requests — {totalCount} pending</p>
          </div>

          {totalCount > 0 && (
            <div className="relative group">
              <RiSearchLine className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 group-focus-within:text-sky-500" size={18} />
              <input
                type="text"
                placeholder="Search user or code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full md:w-64 pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none text-sm"
              />
            </div>
          )}
        </div>

        {filtered.length > 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">User</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Code</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Credits</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Requested</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                  {filtered.map((r) => (
                    <tr key={r._id} className="hover:bg-sky-50/30 dark:hover:bg-sky-900/20 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-900/50 flex items-center justify-center text-xs font-bold text-sky-600 dark:text-sky-400 uppercase">
                            {r.userId?.firstName?.[0]}{r.userId?.lastName?.[0]}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{r.userId?.firstName} {r.userId?.lastName}</p>
                            <p className="text-xs text-gray-500">{r.userId?.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm font-mono font-medium text-gray-900 dark:text-gray-100">{r.code}</td>
                      <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                        {r.credits?.emailCredits > 0 && <div>{r.credits.emailCredits.toLocaleString()} Contacts</div>}
                        {r.credits?.phoneCredits > 0 && <div>{r.credits.phoneCredits.toLocaleString()} Phone</div>}
                        {r.credits?.verificationCredits > 0 && <div>{r.credits.verificationCredits.toLocaleString()} Verifications</div>}
                        {r.credits?.exportCredits > 0 && <div>{r.credits.exportCredits.toLocaleString()} Export</div>}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">{new Date(r.createdAt).toLocaleDateString()}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(r._id)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                          >
                            <RiCheckLine /> Approve
                          </button>
                          <button
                            onClick={() => handleReject(r._id)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                          >
                            <RiCloseLine /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 bg-gray-50/50 dark:bg-gray-900/50 flex items-center justify-between border-t dark:border-gray-700">
              <span className="text-xs text-gray-500 dark:text-gray-400">Page {currentPage} of {totalPages}</span>
              <div className="flex gap-2">
                <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 disabled:opacity-30"><TbPlayerTrackPrevFilled size={12} /></button>
                <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-2 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 disabled:opacity-30"><TbPlayerTrackNextFilled size={12} /></button>
              </div>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={RiSearchLine}
            title={searchTerm ? "No matching requests" : "No Pending Requests"}
            subtitle={searchTerm ? "Try a different search term." : "All redemption requests have been processed."}
            iconColor="text-orange-300"
            size="sm"
          />
        )}
      </div>
    </AdminComponent>
  );
}
