import {
  Plus,
  Bookmark,
  EllipsisVertical,
  ClipboardList,
  ChevronRight,
} from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import useStore from "../../store/store";
import { Link } from "react-router-dom";

const Dashboard = () => {
  const { user } = useStore();
  const emailCredits = user?.credits?.emailCredits || { current: 0, max: 0 };
  const phoneCredits = user?.credits?.phoneCredits || { current: 0, max: 0 };

  return (
    <MainLayout>
      <section id="dashboard-section" className="bg-gray-100">
        <div className="block px-2 py-8 mx-auto">
          <div className="flex flex-col">
            <div className="block gap-4 md:flex md:flex-wrap md:justify-center lg:flex lg:justify-center lg:flex-wrap xl:flex xl:justify-center">
              <div className="w-full md:w-[48%] lg:w-[49%] xl:w-[305px] bg-white border border-gray-300 rounded-md p-6 flex flex-col md:mb-0 lg:mb-0 xl:mb-4 mb-4">
                <div className="flex items-center pb-5 mb-5 border-b border-gray-300">
                  <img
                    src="/logo/Profile-Icon-2.jpg"
                    alt=""
                    className="w-12 h-12 rounded-full"
                  />
                  <div className="ml-4">
                    <div className="text-sm font-semibold text-gray-400">
                      Welcome
                    </div>
                    <div className="text-lg font-semibold text-gray-700">
                      {user ? user?.firstName + " " + user?.lastName : ""}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between mb-3 text-xs text-gray-400">
                    <span>Current plan</span>
                    <span className="text-xs font-semibold text-gray-700">
                      {user?.plan?.name}
                    </span>
                  </div>
                  <div className="flex justify-between mb-3 text-xs text-gray-400">
                    <span>Credits</span>
                    <span className="text-xs font-semibold text-gray-700">
                      {emailCredits.current}
                      <span className="text-xs font-semibold text-gray-400">
                        / {emailCredits.max}
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-between mb-3 text-xs text-gray-400">
                    <span>Verifications</span>
                    <span className="text-xs font-semibold text-gray-700">
                      0{" "}
                      <span className="text-xs font-semibold text-gray-400">
                        / 100
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-between mb-3 text-xs text-gray-400">
                    <span>Phone number credits</span>
                    <span className="text-xs font-semibold text-gray-700">
                      {phoneCredits.current}
                      <span className="text-xs font-semibold text-gray-400">
                        / {phoneCredits.max}
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-between mb-2 text-xs text-gray-400">
                    <span>Next renewal</span>
                    <span className="text-xs font-semibold text-gray-700">
                      Not applicable
                    </span>
                  </div>
                  <Link
                    to="/plans-and-billings"
                    className="flex items-center justify-center w-full h-8 text-sm text-center text-white transition duration-300 ease-in-out bg-blue-500 border border-transparent rounded-sm tr hover:bg-blue-400"
                  >
                    See plans
                  </Link>
                </div>
              </div>

              <div className="w-full md:w-[48%] lg:w-[49%] xl:w-[305px] xl:order-2 bg-white border border-gray-300 rounded-md p-6 flex flex-col md:mb-0 lg:mb-0 xl:mb-4 mb-4">
                <div className="mb-4 text-lg font-medium text-gray-700">
                  Lists
                </div>
                <ul className="space-y-2">
                  <li className="flex items-center justify-between px-1 py-2 border-b border-gray-200 cursor-pointer group hover:bg-gray-100">
                    <div className="flex items-center">
                      <ClipboardList size={18} className="mr-2 text-gray-400" />
                      <span className="text-sm group-hover:text-blue-400">
                        My list
                      </span>
                    </div>
                    <div className="flex">
                      <span className="mr-1 text-sm text-gray-400">2</span>
                      <EllipsisVertical
                        size={18}
                        className="text-gray-400 fa-solid fa-ellipsis-vertical hover:text-blue-600"
                      />
                    </div>
                  </li>
                </ul>
              </div>

              <div className="w-full md:w-[98%] lg:w-[99%] xl:w-[610px] bg-white border border-gray-300 rounded-md p-6 flex flex-col mb-4">
                <div className="flex justify-between mb-5">
                  <div className="flex items-center">
                    <span className="pb-2 mr-4 text-lg font-medium text-gray-600 border-b-2 border-b-blue-400">
                      Recent search
                    </span>
                    <span className="pb-2 text-lg font-medium text-gray-400 cursor-pointer hover:text-gray-600">
                      Saved search
                    </span>
                  </div>
                  <div className="flex items-center text-sm text-blue-600 cursor-pointer hover:underline">
                    <a href="#" className="mr-2">
                      View all
                    </a>
                    <ChevronRight size={18} />
                  </div>
                </div>
                <ul className="space-y-2">
                  <li className="flex items-center justify-between px-1 py-2 border-b border-gray-200 cursor-pointer group hover:bg-gray-100">
                    <div>
                      <div className="text-sm font-medium text-gray-900 group-hover:text-blue-400">
                        With Emails, CEO, Owner
                      </div>
                      <div className="text-xs text-gray-600">June 12</div>
                    </div>
                    <div className="flex items-center text-gray-400">
                      <Bookmark
                        size={18}
                        className="mr-2 fa-solid fa-bookmark hover:text-blue-600"
                      />
                      <EllipsisVertical
                        size={18}
                        className="mr-2 fa-solid fa-bookmark hover:text-blue-600"
                      />
                    </div>
                  </li>
                </ul>
              </div>
            </div>

            <div className="block gap-4 md-flex md:flex-wrap md:justify-center lg:flex lg:justify-center lg:flex-wrap xl:flex xl:justify-center">
              <div className="md:ml-2 lg:ml-0 xl:w-[925px] xl:order-4 bg-white border border-gray-300 rounded-md p-6 lg:mb-0 md:mb-4 mb-4 md:w-[98%] lg:w-[99%] ">
                <div className="flex items-center justify-between mb-4">
                  <div className="text-lg font-medium text-gray-700">Usage</div>
                  <div className="text-gray-600">
                    <span className="px-2 py-1 bg-gray-100 rounded-sm">-1</span>{" "}
                    <span className="px-4 py-1 text-sm text-center text-gray-700 border border-gray-300 rounded-sm cursor-pointer w-36 hover:border-blue-400">
                      {" "}
                      Contacts Saved
                    </span>
                    <input
                      type="date"
                      className="px-2 py-1 ml-2 text-sm border border-gray-300 rounded-sm cursor-pointer hover:border-blue-400"
                    />
                  </div>
                </div>
              </div>

              <div className="w-full md-flex md:flex-wrap md:justify-center lg:flex lg:justify-center lg:flex-wrap  xl:flex-col xl:w-[305px] xl:flex-wrap md:flex gap-4">
                <div className="w-full md:flex md:w-[48%] lg:flex lg:w-[49%] xl:w-[305px] bg-white border border-gray-300 rounded-md p-6 flex flex-col mb-4 md:mb-0 lg:mb-0">
                  <div className="mb-4 text-lg font-medium text-gray-700">
                    Suggested for you
                  </div>
                  <ul className="space-y-2">
                    <li className="flex items-center justify-between px-1 py-2 cursor-pointer group hover:bg-gray-100 ">
                      <div className="flex items-center gap-3">
                        <img
                          src="/images/google-sheet.png"
                          alt="image"
                          className="w-8 h-8"
                        />
                        <div>
                          <div className="text-sm font-medium text-gray-900 group-hover:text-blue-400">
                            Add google sheets add on
                          </div>
                          <div className="text-xs text-gray-600">
                            work faster with g-sheets
                          </div>
                        </div>
                      </div>
                      <Plus
                        size={18}
                        className="text-gray-500 group-hover:text-blue-400"
                      />
                    </li>
                  </ul>
                </div>

                <div className="w-full md:flex md:w-[48%] lg:w-[49%] xl:w-[305px] bg-white border border-gray-300 rounded-md p-6 flex flex-col mb-4 md:mb-0 lg:mb-0">
                  <div className="mb-4 text-lg font-medium text-gray-700">
                    Team
                  </div>
                  <div className="w-32 py-1 text-sm text-center text-gray-700 border border-gray-300 rounded-sm cursor-pointer hover:text-blue-400 hover:border-blue-500">
                    Invite members
                  </div>
                </div>

                <div className="w-full md:flex md:w-[48%] lg:w-[49%] xl:w-[305px] bg-white border border-gray-300 rounded-md p-6 flex flex-col mb-4 lg:mb-0">
                  <div className="mb-4 text-lg font-medium text-gray-700">
                    Integrations
                  </div>
                  <ul className="space-y-2">
                    <li className="flex items-center justify-between px-1 py-2 border-b border-gray-200 cursor-pointer group hover:bg-gray-100">
                      <div className="flex items-center gap-3">
                        <img
                          src="/images/salesforce.png"
                          alt="image"
                          className="w-8 h-8"
                        />
                        <div>
                          <div className="text-sm font-medium text-gray-900 group-hover:text-blue-400">
                            Salesforce
                          </div>
                          <div className="text-xs text-gray-600">CRM</div>
                        </div>
                      </div>
                      <Plus
                        size={18}
                        className="text-gray-500 group-hover:text-blue-400"
                      />
                    </li>
                    <li className="flex items-center justify-between px-1 py-2 border-b border-gray-200 cursor-pointer group hover:bg-gray-100">
                      <div className="flex items-center gap-3">
                        <img
                          src="/images/pipedrive.png"
                          alt="image"
                          className="w-8 h-8 "
                        />
                        <div>
                          <div className="text-sm font-medium text-gray-900 group-hover:text-blue-400">
                            Pipedrive
                          </div>
                          <div className="text-xs text-gray-600">CRM</div>
                        </div>
                      </div>
                      <Plus
                        size={18}
                        className="text-gray-500 group-hover:text-blue-400"
                      />
                    </li>
                    <li className="flex items-center justify-between px-1 py-2 cursor-pointer group hover:bg-gray-100">
                      <div className="flex items-center gap-3">
                        <img
                          src="/images/hubspot.png"
                          alt="image"
                          className="w-8 h-8"
                        />
                        <div>
                          <div className="text-sm font-medium text-gray-900 group-hover:text-blue-400">
                            Hubspot
                          </div>
                          <div className="text-xs text-gray-600">
                            Marketing Automation
                          </div>
                        </div>
                      </div>
                      <Plus
                        size={18}
                        className="text-gray-500 group-hover:text-blue-400"
                      />
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MainLayout>
  );
};

export default Dashboard;
