import { useEffect, useState } from "react";
import { AlignJustify, Loader2 } from "lucide-react"; // Added Loader2
import MainLayout from "../../components/layout/MainLayout";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useStore from "../../store/store";
import Profile from "../../components/common/header/Profile";
import UsageChart from "../../components/common/header/Usage";
import NotificationBar from "../../components/common/header/NotificationBar";
import { getCurrentUser } from "../../api/mutation";
import Integrations from "../../components/common/Integrations";

function SettingsPage() {
  const [showMenu, setShowMenu] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");
  const { user, setUser } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [error, setError] = useState("");

  const isNotificationVisible = activeTab === "notifications";

  const toggleNotificationBar = (value) => {
    if (typeof value === "boolean" && value === false) {
      navigate("/settings/basic");
      return;
    }
    navigate("/settings/basic");
  };

  const [formData, setFormData] = useState({
    email: user?.email || "",
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    phoneNumber: user?.mobile || "",
  });

  const loadProfile = async () => {
    setLoadingProfile(true);
    setError("");

    try {
      const { user: fetchedUser } = await getCurrentUser();
      if (fetchedUser) {
        setUser(fetchedUser);
        setFormData({
          email: fetchedUser.email || "",
          firstName: fetchedUser.firstName || "",
          lastName: fetchedUser.lastName || "",
          phoneNumber: fetchedUser.mobile || "",
        });
      }
    } catch (err) {
      console.error("Error loading profile data:", err);
      setError(err.response?.data?.message || "Failed to load profile data");
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  const handleTabClick = (tab) => {
    navigate(`/settings/${tab}`);
  };

  useEffect(() => {
    const path = location.pathname.replace("/settings", "").replace(/^\//, "");
    setActiveTab(path || "basic");
  }, [location.pathname]);

  const handleSubmit = (e) => {
    e.preventDefault();
  };

  return (
    <MainLayout>
      <section className="block bg-gray-100 lg:flex lg:flex-col min-h-screen">
        <nav className="p-3 bg-white border-b border-b-gray-300">
          <button
            className="ml-5 text-2xl font-normal text-gray-900"
            onClick={() => setShowMenu(!showMenu)}
          >
            Settings
          </button>
        </nav>

        <div className="flex flex-col mb-4 sm:flex-row lg:mx-32 sm:mt-4">
          <div className="flex items-center justify-between px-4 bg-white sm:hidden h-14">
            <div>Your preferences</div>
            <AlignJustify />
          </div>

          {/* Sidebar Navigation */}
          <div className="w-52">
            <div className="flex flex-col space-y-1">
              <div
                className={`flex items-center px-3 text-sm font-semibold rounded-sm cursor-pointer h-11 ${
                  activeTab === "basic"
                    ? "bg-blue-100 text-blue-600"
                    : "text-gray-700 hover:bg-blue-100 hover:text-blue-400"
                }`}
                onClick={() => handleTabClick("basic")}
              >
                Basic info
              </div>

              <Link
                to="/plans-and-billings"
                className="flex items-center px-3 text-sm font-semibold text-gray-700 rounded-sm cursor-pointer h-11 hover:bg-blue-100 hover:text-blue-400"
              >
                Plan & Billings
              </Link>

              <div
                className={`px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold ${
                  activeTab === "usage"
                    ? "bg-blue-100 text-blue-600"
                    : "text-gray-700 hover:bg-blue-100 hover:text-blue-400"
                }`}
                onClick={() => handleTabClick("usage")}
              >
                Usage
              </div>

              <div
                className={`px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold ${
                  activeTab === "notifications"
                    ? "bg-blue-100 text-blue-600"
                    : "text-gray-700 hover:bg-blue-100 hover:text-blue-400"
                }`}
                onClick={() => handleTabClick("notifications")}
              >
                Notifications
              </div>

              <div
                className={`px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold ${
                  activeTab === "api"
                    ? "bg-blue-100 text-blue-600"
                    : "text-gray-700 hover:bg-blue-100 hover:text-blue-400"
                }`}
                onClick={() => handleTabClick("api")}
              >
                API
              </div>

              <div
                className={`px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold ${
                  activeTab === "integrations"
                    ? "bg-blue-100 text-blue-600"
                    : "text-gray-700 hover:bg-blue-100 hover:text-blue-400"
                }`}
                onClick={() => handleTabClick("integrations")}
              >
                Integrations
              </div>

              <div
                className={`px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold ${
                  activeTab === "teams"
                    ? "bg-blue-100 text-blue-600"
                    : "text-gray-700 hover:bg-blue-100 hover:text-blue-400"
                }`}
                onClick={() => handleTabClick("teams")}
              >
                Workspaces & Teams
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-grow ml-4 mr-4 bg-white lg:mr-0 min-h-[500px] rounded-sm shadow-sm">
            {loadingProfile ? (
              <div className="flex flex-col items-center justify-center h-64 w-full">
                <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                <p className="mt-4 text-sm font-medium text-gray-500 animate-pulse">
                  Loading profile data...
                </p>
              </div>
            ) : error ? (
              <div className="m-6 p-4 bg-red-50 border border-red-200 rounded">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            ) : (
              <div className="mt-6">
                {activeTab === "basic" && (
                  <Profile
                    formData={formData}
                    onInputChange={handleInputChange}
                    onSubmit={handleSubmit}
                    userId={user?._id}
                  />
                )}

                <div className="m-5">
                  {activeTab === "usage" && (
                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                      <UsageChart
                        selectedDate={new Date()}
                        planName={user?.plan?.name ?? ""}
                        emailCredits={
                          user?.credits?.emailCredits || { current: 0, max: 0 }
                        }
                        phoneCredits={
                          user?.credits?.phoneCredits || { current: 0, max: 0 }
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="m-5">
                  {activeTab === "notifications" && (
                    <NotificationBar
                      toggleNotificationBar={toggleNotificationBar}
                      isNotificationVisible={isNotificationVisible}
                      inline
                    />
                  )}
                </div>

                <div className="m-5">
                  {activeTab === "api" && (
                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                      <h3 className="text-lg font-semibold text-gray-900 mb-3">
                        API
                      </h3>
                      <p className="text-sm text-gray-500 mb-4">
                        Coming soon: API keys and integration settings will
                        appear here.
                      </p>
                    </div>
                  )}
                </div>

                <div className="m-5">
                  {activeTab === "integrations" && (
                    <div className="p-2">
                      <Integrations variant="settings" />
                    </div>
                  )}
                </div>

                <div className="m-5">
                  {activeTab === "teams" && (
                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                      <h3 className="text-lg font-semibold text-gray-900 mb-3">
                        Workspaces & Teams
                      </h3>
                      <p className="text-sm text-gray-500 mb-4">
                        Coming soon: team management, roles, and permissions.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default SettingsPage;
