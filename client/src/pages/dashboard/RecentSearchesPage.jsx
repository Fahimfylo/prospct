import MainLayout from "../../components/layout/MainLayout";
import RecentSearches from "../../components/search/RecentSearches";
import { useEffect, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../utils/apiConstant";
import useStore from "../../store/store";
import { toast } from "react-toastify";

const ITEMS_PER_PAGE = 8;

const RecentSearchesPage = () => {
  const [searches, setSearches] = useState([]);
  const [savedSearches, setSavedSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const { lastSavedUpdate, setLastSavedUpdate } = useStore();

  useEffect(() => {
    const fetchRecent = async () => {
      try {
        const token = Cookies.get("accessToken");
        const { data } = await axios.get(
          `${API_CONFIG.API_ENDPOINT}/api/recent-searches`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        setSearches(data);
      } catch (err) {
        console.error("Failed to fetch recent searches", err);
        toast.error("Failed to load recent searches");
      } finally {
        setLoading(false);
      }
    };
    fetchRecent();
  }, []);

  useEffect(() => {
    const fetchSaved = async () => {
      try {
        const token = Cookies.get("accessToken");
        const { data } = await axios.get(
          `${API_CONFIG.API_ENDPOINT}/api/saved-searches`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        setSavedSearches(data);
      } catch (err) {
        console.error("Failed to fetch saved searches", err);
      }
    };
    fetchSaved();
  }, [lastSavedUpdate]);

  const handleSaveAll = () => {
    toast.info(
      <div>
        <p>Save all recent searches?</p>
        <div className="flex gap-2 mt-2 justify-end">
          <button
            onClick={async () => {
              toast.dismiss();
              try {
                const token = Cookies.get("accessToken");
                let saved = 0;
                for (const search of searches) {
                  try {
                    await axios.post(
                      `${API_CONFIG.API_ENDPOINT}/api/saved-searches`,
                      {
                        searchName: "Custom Search",
                        filters:
                          search.searchParams?.filters || search.filters || {},
                        excludedFilters:
                          search.searchParams?.excludedFilters || {},
                      },
                      { headers: { Authorization: `Bearer ${token}` } },
                    );
                    saved++;
                  } catch (err) {
                    console.error("Failed to save individual search", err);
                  }
                }
                setLastSavedUpdate(Date.now());
                toast.success(
                  `${saved} search${saved !== 1 ? "es" : ""} saved`,
                );
              } catch (err) {
                console.error("Save all failed", err);
                toast.error("Failed to save all searches");
              }
            }}
            className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Confirm
          </button>
          <button
            onClick={() => toast.dismiss()}
            className="px-3 py-1 text-sm bg-gray-400 text-white rounded hover:bg-gray-500"
          >
            Cancel
          </button>
        </div>
      </div>,
      { autoClose: false },
    );
  };

  const handleUnsaveAll = () => {
    toast.info(
      <div>
        <p>Remove all saved searches?</p>
        <div className="flex gap-2 mt-2 justify-end">
          <button
            onClick={async () => {
              toast.dismiss();
              try {
                const token = Cookies.get("accessToken");
                let removed = 0;
                for (const saved of savedSearches) {
                  try {
                    await axios.delete(
                      `${API_CONFIG.API_ENDPOINT}/api/saved-searches/${saved._id}`,
                      {
                        headers: { Authorization: `Bearer ${token}` },
                      },
                    );
                    removed++;
                  } catch (err) {
                    console.error("Failed to remove individual search", err);
                  }
                }
                setLastSavedUpdate(Date.now());
                toast.success(
                  `${removed} search${removed !== 1 ? "es" : ""} removed from saved`,
                );
              } catch (err) {
                console.error("Unsave all failed", err);
                toast.error("Failed to unsave all");
              }
            }}
            className="px-3 py-1 text-sm bg-orange-500 text-white rounded hover:bg-orange-600"
          >
            Confirm
          </button>
          <button
            onClick={() => toast.dismiss()}
            className="px-3 py-1 text-sm bg-gray-400 text-white rounded hover:bg-gray-500"
          >
            Cancel
          </button>
        </div>
      </div>,
      { autoClose: false },
    );
  };

  const handleDeleteAll = () => {
    toast.info(
      <div>
        <p>Delete all recent searches? This cannot be undone.</p>
        <div className="flex gap-2 mt-2 justify-end">
          <button
            onClick={async () => {
              toast.dismiss();
              try {
                const token = Cookies.get("accessToken");
                let deleted = 0;
                for (const search of searches) {
                  try {
                    await axios.delete(
                      `${API_CONFIG.API_ENDPOINT}/api/recent-searches/${search._id}`,
                      {
                        headers: { Authorization: `Bearer ${token}` },
                      },
                    );
                    deleted++;
                  } catch (err) {
                    console.error("Failed to delete individual search", err);
                  }
                }
                setSearches([]);
                toast.success(
                  `${deleted} search${deleted !== 1 ? "es" : ""} deleted`,
                );
              } catch (err) {
                console.error("Delete all failed", err);
                toast.error("Failed to delete all");
              }
            }}
            className="px-3 py-1 text-sm bg-red-500 text-white rounded hover:bg-red-600"
          >
            Confirm
          </button>
          <button
            onClick={() => toast.dismiss()}
            className="px-3 py-1 text-sm bg-gray-400 text-white rounded hover:bg-gray-500"
          >
            Cancel
          </button>
        </div>
      </div>,
      { autoClose: false },
    );
  };

  // Pagination
  const totalPages = Math.ceil(searches.length / ITEMS_PER_PAGE);
  const currentItems = searches.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  return (
    <MainLayout>
      <section className="bg-gray-100 py-8">
        <div className="max-w-4xl mx-auto bg-white border border-gray-300 rounded-md p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold text-gray-700">
              Recent Searches
            </h2>
            {searches.length > 0 && (
              <div className="flex gap-2">
                <button
                  onClick={handleSaveAll}
                  className="px-3 py-1.5 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 transition"
                >
                  Save all
                </button>
                <button
                  onClick={handleUnsaveAll}
                  disabled={savedSearches.length === 0}
                  className="px-3 py-1.5 text-sm bg-orange-500 text-white rounded hover:bg-orange-600 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Unsave all
                </button>
                <button
                  onClick={handleDeleteAll}
                  className="px-3 py-1.5 text-sm bg-red-500 text-white rounded hover:bg-red-600 transition"
                >
                  Delete all
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="text-gray-400">Loading...</div>
          ) : (
            <RecentSearches
              searches={currentItems}
              savedSearches={savedSearches}
              onDelete={(id) =>
                setSearches((prev) => prev.filter((s) => s._id !== id))
              }
            />
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              {Array.from({ length: totalPages }, (_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`px-3 py-1 rounded border ${currentPage === i + 1 ? "bg-blue-500 text-white" : "bg-gray-200"}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </MainLayout>
  );
};

export default RecentSearchesPage;
