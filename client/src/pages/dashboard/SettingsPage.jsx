import { useState } from "react";
import { AlignJustify } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { Link } from "react-router-dom";
import useStore from "../../store/store";
import Profile from "../../components/common/header/Profile";

function SettingsPage() {
  const [showMenu, setShowMenu] = useState(false);
  const { user } = useStore();

  const [formData, setFormData] = useState({
    email: user?.email || "",
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    phoneNumber: user?.mobile || "",
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // console.log(formData);
  };

  return (
    <MainLayout>
      <section className="block bg-gray-100 lg:flex lg:flex-col">
        <nav className="p-3 bg-white border-b border-b-gray-300">
          <button
            className="ml-5 text-2xl font-normal text-gray-900 "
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
              <div className="flex items-center px-3 text-sm font-semibold text-gray-700 transition duration-300 ease-out rounded-sm cursor-pointer h-11 text-md hover:bg-blue-100 hover:text-blue-400 hover:ease-out">
                Basic info
              </div>
              <Link
                to="/plans-and-billings"
                className="flex items-center px-3 text-sm font-semibold text-gray-700 transition duration-300 ease-out rounded-sm cursor-pointer h-11 text-md hover:bg-blue-100 hover:text-blue-400 hover:ease-out"
              >
                Plan & Billings
              </Link>
              <div className="px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm text-md font-semibold text-gray-700 hover:bg-blue-100 hover:text-blue-400 transition duration-300 ease-out hover:ease-out">
                Usage
              </div>
              <div className="px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm text-md font-semibold text-gray-700 hover:bg-blue-100 hover:text-blue-400 transition duration-300 ease-out hover:ease-out">
                Notifications
              </div>
              <div className="px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm text-md font-semibold text-gray-700 hover:bg-blue-100 hover:text-blue-400 transition duration-300 ease-out hover:ease-out">
                API
              </div>
              <div className="px-3 flex items-center h-11 text-sm cursor-pointer rounded-sm text-md font-semibold text-gray-700 hover:bg-blue-100 hover:text-blue-400 transition duration-300 ease-out hover:ease-out">
                Workspaces & Teams
              </div>
              {/* Add more filter options as needed */}
            </div>
          </div>

          <div className="flex-grow ml-4 mr-4 bg-white lg:mr-0">
            <Profile
              formData={formData}
              onInputChange={handleInputChange}
              onSubmit={handleSubmit}
            />
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default SettingsPage;
