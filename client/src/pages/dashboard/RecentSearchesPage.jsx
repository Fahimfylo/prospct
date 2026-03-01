import MainLayout from "../../components/layout/MainLayout";
import RecentSearches from "../../components/search/RecentSearches";
import { useEffect, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../utils/apiConstant";

const RecentSearchesPage = () => {
  const [searches, setSearches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecent = async () => {
      try {
        const token = Cookies.get("accessToken");
        const { data } = await axios.get(`${API_CONFIG.API_ENDPOINT}/api/recent-searches`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSearches(data);
      } catch (err) {
        console.error("Failed to fetch recent searches", err);
      } finally {
        setLoading(false);
      }
    };

    fetchRecent();
  }, []);

  return (
    <MainLayout>
      <section className="bg-gray-100 py-8">
        <div className="max-w-4xl mx-auto bg-white border border-gray-300 rounded-md p-6">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">
            Recent Searches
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

export default RecentSearchesPage;
