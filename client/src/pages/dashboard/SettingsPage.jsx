import { useEffect, useState } from "react";
import { AlignJustify } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { Link } from "react-router-dom";
import useStore from "../../store/store";
import Profile from "../../components/common/header/Profile";
import { getCurrentUser } from "../../api/mutation";

function SettingsPage() {
  const [showMenu, setShowMenu] = useState(false);
  const { user, setUser } = useStore();
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [error, setError] = useState("");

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

  const handleSubmit = (e) => {
    e.preventDefault();
  };

  return (
    <MainLayout>
      <section className="block bg-gray-100 lg:flex lg:flex-col">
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

          <div className="w-52">
            <div>
              <div className="flex items-center px-3 text-sm font-semibold text-gray-700 rounded-sm cursor-pointer h-11 hover:bg-blue-100 hover:text-blue-400">
                Basic info
              </div>

              <Link
                to="/plans-and-billings"
                className="flex items-center px-3 text-sm font-semibold text-gray-700 rounded-sm cursor-pointer h-11 hover:bg-blue-100 hover:text-blue-400"
              >
                Plan & Billings
              </Link>

              <div className="px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold text-gray-700 hover:bg-blue-100 hover:text-blue-400">
                Usage
              </div>

              <div className="px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold text-gray-700 hover:bg-blue-100 hover:text-blue-400">
                Notifications
              </div>

              <div className="px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold text-gray-700 hover:bg-blue-100 hover:text-blue-400">
                API
              </div>

              <div className="px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm font-semibold text-gray-700 hover:bg-blue-100 hover:text-blue-400">
                Workspaces & Teams
              </div>
            </div>
          </div>

          <div className="flex-grow ml-4 mr-4 bg-white lg:mr-0">
            {loadingProfile ? (
              <div className="mt-6 p-4 bg-white border rounded">
                <p className="text-sm text-gray-500">Loading profile data...</p>
              </div>
            ) : error ? (
              <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            ) : (
              <Profile
                formData={formData}
                onInputChange={handleInputChange}
                onSubmit={handleSubmit}
                userId={user?._id}
              />
            )}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default SettingsPage;
