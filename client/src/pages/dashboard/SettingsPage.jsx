import { useState } from "react";
import { Image, AlignJustify } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { Link } from "react-router-dom";
import useStore from "../../store/store";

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
              {/* Add more filter options as needed */}
            </div>
          </div>

          <div className="flex-grow ml-4 mr-4 bg-white lg:mr-0">
            <div>
              <h2 className="px-4 py-5 text-xl font-medium text-gray-700">
                Basic info
              </h2>
              <form onSubmit={handleSubmit}>
                <div className="px-4 py-6 border-t border-gray-300">
                  <div className="flex items-center">
                    <div>
                      <Image className="w-20 h-20 text-gray-200 rounded-full" />
                    </div>
                    <div className="ml-4">
                      <div className="font-semibold text-gray-700">
                        Profile photo
                      </div>
                      <div className="mb-2 text-sm text-gray-600">
                        Photo should be at least 300px × 300px
                      </div>
                      <div>
                        <button className="px-3 py-1 text-sm text-gray-800 transition duration-300 ease-out bg-gray-100 border border-gray-300 rounded hover:text-blue-500 hover:border-blue-500 hover:bg-white hover:ease-out">
                          Upload photo
                        </button>
                        <button className="px-3 py-1 ml-2 text-sm text-red-600 transition duration-300 ease-out bg-white border border-red-500 rounded hover:bg-red-500 hover:text-white hover:ease-out">
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="w-4/6">
                    <div className="flex mt-4 ">
                      <div className="flex-grow mr-6">
                        <div className="mt-2 mb-1 text-sm text-gray-700">
                          First name
                        </div>
                        <input
                          className="w-full h-10 border border-gray-300 rounded hover:border hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                          type="text"
                          name="firstName"
                          value={formData.firstName}
                          onChange={handleInputChange}
                        />
                      </div>
                      <div className="flex-grow">
                        <div className="mt-2 mb-1 text-sm text-gray-700">
                          Last name
                        </div>
                        <input
                          className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                          type="text"
                          name="lastName"
                          value={formData.lastName}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="mt-2 mb-1 text-sm text-gray-700">
                        Email
                      </div>
                      <input
                        className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                        type="text"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                      />
                    </div>

                    <div className="mt-4">
                      <div className="mt-2 mb-1 text-sm text-gray-700">
                        Phone number
                      </div>
                      <input
                        className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                        type="text"
                        name="phoneNumber"
                        value={formData.phoneNumber}
                        onChange={handleInputChange}
                      />
                    </div>

                    <button className="h-10 mt-5 font-medium text-white transition duration-300 ease-in bg-blue-500 rounded w-28 hover:bg-blue-400 hover:ease-out">
                      Save
                    </button>
                  </div>
                </div>
              </form>
              <div className="px-4 py-5 border-t border-gray-300">
                <div className="text-sm text-blue-600 cursor-pointer">
                  Delete account
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default SettingsPage;
