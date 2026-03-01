import MainLayout from "../../components/layout/MainLayout";
import SavedSearches from "../../components/search/SavedSearches";
import { useEffect, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../utils/apiConstant";

const SavedSearchesPage = () => {
  const [searches, setSearches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSaved = async () => {
      try {
        const token = Cookies.get("accessToken");
        const { data } = await axios.get(`${API_CONFIG.API_ENDPOINT}/api/saved-searches`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSearches(data);
      } catch (err) {
        console.error("Failed to fetch saved searches", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSaved();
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
            <SavedSearches searches={searches} />
          )}
        </div>
      </section>
    </MainLayout>
  );
};

export default SavedSearchesPage;
