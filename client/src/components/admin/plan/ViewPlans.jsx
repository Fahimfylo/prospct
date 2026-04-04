import { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import { RiExpandUpDownFill, RiSearchLine, RiAddLine, RiArrowLeftLine, RiPriceTag3Line } from "react-icons/ri";
import { HiDotsVertical } from "react-icons/hi";
import { Link, useNavigate } from "react-router-dom";
import AdminComponent from "../AdminComponent";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

// Define plan order
const PLAN_ORDER = {
  free: 1,
  basic: 2,
  professional: 3,
  premium: 4,
};

const sortPlansByType = (plansArray) => {
  return plansArray.sort((a, b) => {
    const typeA = (a.type || a.name || "").toLowerCase();
    const typeB = (b.type || b.name || "").toLowerCase();
    const orderA = PLAN_ORDER[typeA] || 999;
    const orderB = PLAN_ORDER[typeB] || 999;
    return orderA - orderB;
  });
};

export default function ViewPlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [totalCount, setTotalCount] = useState(0);
  const [activeId, setActiveId] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);

  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  const fetchplanData = useCallback(async () => {
    setLoading(true);
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      setError("Session expired. Please log in.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${BASE_URL}/api/plans/`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const sortedPlans = sortPlansByType(response.data.plans || []);
      setPlans(sortedPlans);
      setTotalCount(response.data.totalCount || 0);
      setError("");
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
  }, []);

  useEffect(() => {
    fetchplanData();
  }, [fetchplanData]);

  const handleDelete = (e, id) => {
    e.stopPropagation();
    toast.info(
      <div className="p-1">
        <p className="text-md font-semibold text-white tracking-tight">
          Delete this plan?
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
                await axios.delete(`${BASE_URL}/api/plans/delete/${id}`, {
                  headers: { Authorization: `Bearer ${token}` },
                });
                toast.success("Plan deleted successfully!");
                setActiveId(null);
                // Fetch and sort plans after deletion
                const response = await axios.get(`${BASE_URL}/api/plans/`, {
                  headers: { Authorization: `Bearer ${token}` },
                });
                const sortedPlans = sortPlansByType(response.data.plans || []);
                setPlans(sortedPlans);
                setTotalCount(response.data.totalCount || 0);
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

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setActiveId(null);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const StatusBadge = ({ status }) => (
    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter ${status !== 'active' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
      {status === 'active' ? 'Active' : 'Inactive'}
    </span>
  );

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
              <p className="text-gray-600 font-medium">Loading plans...</p>
            </div>
          </div>
        )}

        {/* Header Area */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 tracking-tight">Plan Directory</h1>
            <p className="text-sm text-gray-500">Overview of all active and inactive subscription plans</p>
          </div>

          {!selectedPlan && (
            <div className="flex items-center gap-3">
              {totalCount >= 4 ? (
                <button
                  disabled
                  title="A maximum of 4 subscription plans can be active at a time."
                  className="flex items-center gap-2 bg-sky-400 cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm opacity-70"
                >
                  <RiAddLine size={18} /> Add Plan
                </button>
              ) : (
                <Link to="/admin/plans/add" className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm">
                  <RiAddLine size={18} /> Add Plan
                </Link>
              )}
            </div>
          )}
        </div>

        {!selectedPlan ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50 border-b border-gray-100">
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Plan Name</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Monthly</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Yearly</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Duration</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Status</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {plans.length > 0 ? (
                    plans.map((plan) => (
                      <tr key={plan._id} onClick={() => setSelectedPlan(plan)} className="hover:bg-sky-50/30 transition-colors cursor-pointer">
                        <td className="px-6 py-4">
                          <div className="font-medium text-gray-900">{plan.name}</div>
                          <div className="text-xs text-gray-500 truncate max-w-[200px]">{plan.description}</div>
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-gray-700">
                          ${plan.pricing?.monthly?.price || 0}
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-gray-700">
                          ${plan.pricing?.yearly?.price || 0}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 capitalize">
                          {plan.duration}
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge status={plan.status} />
                        </td>
                        <td className="px-6 py-4 text-right relative">
                          <button onClick={(e) => { e.stopPropagation(); setActiveId(activeId === plan._id ? null : plan._id); }} className="p-2 hover:bg-white rounded-full transition-colors">
                            <HiDotsVertical className="text-gray-400" />
                          </button>
                          {activeId === plan._id && (
                            <div ref={dropdownRef} className="absolute right-6 top-10 w-32 bg-white border shadow-xl rounded-lg z-30 py-1">
                              <button onClick={(e) => { e.stopPropagation(); navigate(`/admin/update-plan/${plan._id}`, { state: { plan } }); }} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-sky-50">Update</button>
                              <button onClick={(e) => handleDelete(e, plan._id)} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50">Delete</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : !loading ? (
                    <tr><td colSpan="6" className="px-6 py-12 text-center text-gray-400">No plans found.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>


          </div>
        ) : (
          /* Detailed Plan View */
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-6 border-b flex items-center justify-between bg-gray-50/50">
              <button onClick={() => setSelectedPlan(null)} className="flex items-center gap-2 text-gray-500 hover:text-sky-600 transition-colors text-sm font-medium">
                <RiArrowLeftLine /> Back to Directory
              </button>
              <StatusBadge status={selectedPlan.status} />
            </div>

            <div className="p-8 grid md:grid-cols-3 gap-8">
              {/* Profile Card */}
              <div className="text-center md:text-left border-b md:border-b-0 md:border-r pb-8 md:pb-0 md:pr-8">
                <div className="w-24 h-24 mx-auto md:mx-0 bg-sky-100 rounded-2xl flex items-center justify-center mb-4 overflow-hidden shadow-inner">
                  <RiPriceTag3Line size={40} className="text-sky-500" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 leading-tight">{selectedPlan.name}</h2>
                <div className="mt-2 text-xs font-semibold text-gray-500 uppercase tracking-widest">{selectedPlan.type} Plan</div>
                <p className="text-sm text-gray-500 mt-4 leading-relaxed">{selectedPlan.description}</p>
              </div>

              {/* Data Grid */}
              <div className="md:col-span-2 space-y-8">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  <div><label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Monthly Base</label><p className="text-lg font-bold text-gray-900">${selectedPlan.pricing?.monthly?.price || 0}</p></div>
                  <div><label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Yearly Base</label><p className="text-lg font-bold text-gray-900">${selectedPlan.pricing?.yearly?.price || 0}</p></div>
                  <div><label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Duration</label><p className="text-sm font-medium capitalize mt-1">{selectedPlan.duration}</p></div>
                </div>

                <div className="bg-gray-50 p-6 rounded-xl border border-gray-100">
                  <h3 className="text-xs font-bold text-gray-500 uppercase mb-4 tracking-widest">Resource Allocation</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex justify-between items-center text-sm"><span className="text-gray-500">Email Credits</span><span className="font-semibold text-gray-900">{selectedPlan.features?.emailCredits?.max || 0}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-gray-500">Phone Credits</span><span className="font-semibold text-gray-900">{selectedPlan.features?.phoneCredits?.max || 0}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-gray-500">Verification</span><span className="font-semibold text-gray-900">{selectedPlan.features?.verificationCredits?.max || 0}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-gray-500">Export</span><span className="font-semibold text-gray-900">{selectedPlan.features?.exportCredits?.max || 0}</span></div>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button onClick={(e) => { e.stopPropagation(); navigate(`/admin/update-plan/${selectedPlan._id}`, { state: { plan: selectedPlan } }); }} className="flex-1 bg-sky-600 text-white py-2.5 rounded-lg font-semibold hover:bg-sky-700 transition-shadow shadow-md">Update Plan Details</button>
                  <button onClick={(e) => { handleDelete(e, selectedPlan._id); setSelectedPlan(null); }} className="px-6 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium">Delete</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminComponent>
  );
}
