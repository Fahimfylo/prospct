import MainLayout from "../../components/layout/MainLayout";
import RecentSearches from "../../components/search/RecentSearches";
import { useEffect, useState } from "react";
import api from "../../utils/apiConstant";

const SavedSearchesPage = () => {
  const [searches, setSearches] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAllRecentSearches = async () => {
    try {
      const { data } = await api.get("/api/saved-searches");
      setSearches(data);
    } catch (err) {
      console.error("Failed to fetch recent searches", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllRecentSearches();
  }, []);

  return (
    <MainLayout>
      <section className="bg-gray-100 py-8">
        <div className="max-w-4xl mx-auto bg-white border border-gray-300 rounded-md p-6">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">
            Saved Searches
          </h2>

          {loading ? (
            <div className="text-gray-400">Loading...</div>
          ) : (
            <RecentSearches searches={searches} />
          )}
        </div>
      </section>
    </MainLayout>
  );
};

export default SavedSearchesPage;
