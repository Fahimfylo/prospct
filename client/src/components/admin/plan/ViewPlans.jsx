import { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import { RiExpandUpDownFill, RiSearchLine, RiAddLine, RiArrowLeftLine, RiPriceTag3Line } from "react-icons/ri";
import { HiDotsVertical } from "react-icons/hi";
import { Link, useNavigate } from "react-router-dom";
import AdminComponent from "../AdminComponent";
import EmptyState from "../EmptyState";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

// Define plan order
const PLAN_ORDER = {
  free: 1,
  basic: 2,
  professional: 3,
  premium: 4,
  custom: 5,
};

const sortPlansByType = (plansArray) => {
  if (!plansArray || plansArray.length === 0) return [];
  
  // Create a copy to avoid mutating original array
  const plansCopy = [...plansArray];
  
  return plansCopy.sort((a, b) => {
    // Use the name field for sorting
    const nameA = (a.name || "").toLowerCase().trim();
    const nameB = (b.name || "").toLowerCase().trim();
    
    // Match plan names to order keys
    const getPlanOrder = (name) => {
      // Check for exact matches first
      if (name === 'free' || name === 'free plan') return 1;
      if (name === 'basic' || name === 'basic plan') return 2;
      if (name === 'professional' || name === 'professional plan') return 3;
      if (name === 'premium' || name === 'premium plan') return 4;
      if (name === 'custom' || name === 'custom plan') return 5;
      
      // Then check for partial matches
      if (name.includes('free')) return 1;
      if (name.includes('basic')) return 2;
      if (name.includes('professional')) return 3;
      if (name.includes('premium')) return 4;
      if (name.includes('custom')) return 5;
      
      return 999;
    };
    
    const orderA = getPlanOrder(nameA);
    const orderB = getPlanOrder(nameB);
    
    console.log(`Sorting: ${nameA} (order: ${orderA}) vs ${nameB} (order: ${orderB})`);
    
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

      console.log("Fetched plans:", response.data.plans);
      const sortedPlans = sortPlansByType(response.data.plans || []);
      console.log("Sorted plans:", sortedPlans);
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
    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter ${status !== 'active' ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400' : 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'}`}>
      {status === 'active' ? 'Active' : 'Inactive'}
    </span>
  );

  return (
    <AdminComponent>
      <div className="max-w-7xl mx-auto p-4 md:p-6">

        {/* Loading Overlay */}
        {loading && (
          <div className="fixed inset-0 flex items-center justify-center bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm z-40">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 mb-4">
                <div className="w-12 h-12 border-4 border-sky-200 dark:border-sky-800 border-t-sky-600 rounded-full animate-spin"></div>
              </div>
              <p className="text-gray-600 dark:text-gray-300 font-medium">Loading plans...</p>
            </div>
          </div>
        )}

        {/* Header Area - only show when plans exist */}
        {!selectedPlan && plans.length > 0 && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100 tracking-tight">Plan Directory</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">Overview of all active and inactive subscription plans</p>
            </div>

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
                <Link to="/admin/plans/add?type=official" className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm">
                  <RiAddLine size={18} /> Add Plan
                </Link>
              )}
            </div>
          </div>
        )}

        {!selectedPlan ? (
          plans.length > 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                      <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Plan Name</th>
                      <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Monthly</th>
                      <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Yearly</th>
                      <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Duration</th>
                      <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Status</th>
                      <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                    {plans.map((plan) => (
                      <tr key={plan._id} onClick={() => setSelectedPlan(plan)} className="hover:bg-sky-50/30 dark:hover:bg-sky-900/20 transition-colors cursor-pointer">
                        <td className="px-6 py-4">
                          <div className="font-medium text-gray-900 dark:text-gray-100">{plan.name}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">{plan.description}</div>
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          ${plan.pricing?.monthly?.price || 0}
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                          ${plan.pricing?.yearly?.price || 0}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400 capitalize">
                          {plan.duration}
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge status={plan.status} />
                        </td>
                        <td className="px-6 py-4 text-right relative">
                          <button onClick={(e) => { e.stopPropagation(); setActiveId(activeId === plan._id ? null : plan._id); }} className="p-2 hover:bg-white dark:hover:bg-gray-700 rounded-full transition-colors">
                            <HiDotsVertical className="text-gray-400 dark:text-gray-500" />
                          </button>
                          {activeId === plan._id && (
                            <div ref={dropdownRef} className="absolute right-6 top-10 w-32 bg-white dark:bg-gray-800 border dark:border-gray-700 shadow-xl rounded-lg z-30 py-1">
                              <button onClick={(e) => { e.stopPropagation(); navigate(`/admin/update-plan/${plan._id}`, { state: { plan } }); }} className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-sky-50 dark:hover:bg-sky-900/30">Update</button>
                              <button onClick={(e) => handleDelete(e, plan._id)} className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30">Delete</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : !loading ? (
            <EmptyState
              icon={RiPriceTag3Line}
              title="No plans found"
              subtitle="Create your first subscription plan to get started. You can add up to 4 plans."
              actionLabel="Add Plan"
              actionPath="/admin/plans/add"
              size="lg"
              iconColor="text-sky-600"
            />
          ) : null
        ) : (
          /* Detailed Plan View */
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="p-6 border-b dark:border-gray-700 flex items-center justify-between bg-gray-50/50 dark:bg-gray-900/50">
              <button onClick={() => setSelectedPlan(null)} className="flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors text-sm font-medium">
                <RiArrowLeftLine /> Back to Directory
              </button>
              <StatusBadge status={selectedPlan.status} />
            </div>

            <div className="p-8 grid md:grid-cols-3 gap-8">
              {/* Profile Card */}
              <div className="text-center md:text-left border-b md:border-b-0 md:border-r dark:border-gray-700 pb-8 md:pb-0 md:pr-8">
                <div className="w-24 h-24 mx-auto md:mx-0 bg-sky-100 dark:bg-sky-900/30 rounded-2xl flex items-center justify-center mb-4 overflow-hidden shadow-inner">
                  <RiPriceTag3Line size={40} className="text-sky-500 dark:text-sky-400" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 leading-tight">{selectedPlan.name}</h2>
                <div className="mt-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">{selectedPlan.type} Plan</div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-4 leading-relaxed">{selectedPlan.description}</p>
              </div>

              {/* Data Grid */}
              <div className="md:col-span-2 space-y-8">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  <div><label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block mb-1">Monthly Base</label><p className="text-lg font-bold text-gray-900 dark:text-gray-100">${selectedPlan.pricing?.monthly?.price || 0}</p></div>
                  <div><label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block mb-1">Yearly Base</label><p className="text-lg font-bold text-gray-900 dark:text-gray-100">${selectedPlan.pricing?.yearly?.price || 0}</p></div>
                  <div><label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block mb-1">Duration</label><p className="text-sm font-medium capitalize mt-1 text-gray-900 dark:text-gray-100">{selectedPlan.duration}</p></div>
                </div>

                <div className="bg-gray-50 dark:bg-gray-900/50 p-6 rounded-xl border border-gray-100 dark:border-gray-700">
                  <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-4 tracking-widest">Resource Allocation</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex justify-between items-center text-sm"><span className="text-gray-500 dark:text-gray-400">Email Credits</span><span className="font-semibold text-gray-900 dark:text-gray-100">{selectedPlan.features?.emailCredits?.max || 0}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-gray-500 dark:text-gray-400">Phone Credits</span><span className="font-semibold text-gray-900 dark:text-gray-100">{selectedPlan.features?.phoneCredits?.max || 0}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-gray-500 dark:text-gray-400">Verification</span><span className="font-semibold text-gray-900 dark:text-gray-100">{selectedPlan.features?.verificationCredits?.max || 0}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-gray-500 dark:text-gray-400">Export</span><span className="font-semibold text-gray-900 dark:text-gray-100">{selectedPlan.features?.exportCredits?.max || 0}</span></div>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button onClick={(e) => { e.stopPropagation(); navigate(`/admin/update-plan/${selectedPlan._id}`, { state: { plan: selectedPlan } }); }} className="flex-1 bg-sky-600 text-white py-2.5 rounded-lg font-semibold hover:bg-sky-700 transition-shadow shadow-md">Update Plan Details</button>
                  <button onClick={(e) => { handleDelete(e, selectedPlan._id); setSelectedPlan(null); }} className="px-6 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors font-medium">Delete</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminComponent>
  );
}
