import { useState } from "react";
import MainLayout from "../../components/layout/MainLayout";
import { MdGroupAdd, MdEmail } from "react-icons/md";
import { HiBuildingOffice2 } from "react-icons/hi2";
import { HiLink } from "react-icons/hi";
import EnrichProfile from "../../components/enrich/EnrichProfile";

const EnrichPage = () => {
  const [activeTab, setActiveTab] = useState("lead");

  const handleFindLead = async(e) =>{
    
  }

  return (
    <MainLayout>
      <div id="enrich-section">
        <nav className="flex px-4 py-3 bg-white border-b border-gray-200 shadow section-nav">
          <div
            id="second-section-header"
            className="ml-4 text-xl font-semibold search-left lg:flex"
          >
            Enrich
          </div>
        </nav>

        <div className="w-4/6 p-8 mx-auto mt-12 bg-white rounded-md shadow-md custom-form-container">
          <div className="flex flex-col enrich-types md:flex-row">
            <div
              id="lead-form-tab"
              className={`custom-tabs-tab cursor-pointer flex items-center p-3 text-gray-700 ${
                activeTab === "lead"
                  ? "border-b-2 border-blue-600 text-gray-900"
                  : ""
              }`}
              onClick={() => setActiveTab("lead")}
            >
              <div className="flex items-center custom-tab-content">
                <MdGroupAdd
                  size="23"
                  className="mr-2 text-lg text-blue-600 fa-solid fa-users"
                />
                Find lead
              </div>
            </div>
            <div
              id="company-form-tab"
              className={`custom-tabs-tab cursor-pointer flex items-center p-3 text-gray-700 ${
                activeTab === "company"
                  ? "border-b-2 border-blue-600 text-gray-900"
                  : ""
              }`}
              onClick={() => setActiveTab("company")}
            >
              <div className="flex items-center custom-tab-content">
                <HiBuildingOffice2
                  size="23"
                  className="mr-2 text-lg text-blue-600 fas fa-building"
                />
                Find company
              </div>
            </div>
            <div
              id="lurl-form-tab"
              className={`custom-tabs-tab cursor-pointer flex items-center p-3 text-gray-700 ${
                activeTab === "lurl"
                  ? "border-b-2 border-blue-600 text-gray-900"
                  : ""
              }`}
              onClick={() => setActiveTab("lurl")}
            >
              <div className="flex items-center custom-tab-content">
                <HiLink
                  size="23"
                  className="mr-2 text-lg text-blue-600 fas fa-link"
                />
                Find by LinkedIn URL
              </div>
            </div>
            <div
              id="email-form-tab"
              className={`custom-tabs-tab cursor-pointer flex items-center p-3 text-gray-700 ${
                activeTab === "email"
                  ? "border-b-2 border-blue-600 text-gray-900"
                  : ""
              }`}
              onClick={() => setActiveTab("email")}
            >
              <div className="flex items-center custom-tab-content">
                <MdEmail
                  size="23"
                  className="mr-2 text-lg text-blue-600 fas fa-envelope"
                />
                Email lookup
              </div>
            </div>
          </div>
          <hr className="" />
          {activeTab === "lead" && (
            <form
              id="lead-form"
              className="items-center justify-between my-5 enrich-sec-form md:flex"
            >
              <input
                className="box-border w-2/5 h-10 p-3 mr-2 border border-gray-300 rounded-sm lead-box"
                type="text"
                name="name"
                placeholder="Enter lead name"
              />
              <span className="inline-flex items-center h-10 p-2 mx-2 text-lg text-gray-500 bg-gray-100 border border-gray-200 rounded-md at">
                @
              </span>
              <input
                className="box-border w-2/5 h-10 p-3 mr-2 border border-gray-300 rounded-sm lead-box"
                type="text"
                name="domain"
                placeholder="Enter domain name"
              />
              <button
                type="submit"
                className="mt-2 text-white bg-blue-600 rounded-sm cursor-pointer lead-btn h-9 w-28 md:mt-0"
              >
                Find Lead
              </button>
            </form>
          )}
          {activeTab === "company" && (
            <div
              id="company-form"
              className="items-center justify-between block my-5 enrich-sec-form md:flex"
            >
              <input
                className="box-border w-full h-10 p-3 mr-2 border border-gray-300 rounded-md other-box"
                type="text"
                name="name"
                placeholder="Enter company name"
              />
              <button className="mt-2 text-white bg-blue-600 rounded-sm cursor-pointer lead-btn h-9 w-36 md:mt-0">
                Find Company
              </button>
            </div>
          )}
          {activeTab === "lurl" && (
            <div
              id="Lurl-form"
              className="items-center justify-between block my-5 enrich-sec-form md:flex"
            >
              <input
                className="box-border w-full h-10 p-3 mr-2 border border-gray-300 rounded-sm other-box"
                type="text"
                name="name"
                placeholder="Enter LinkedIn URL"
              />
              <button className="mt-2 text-white bg-blue-600 rounded-sm cursor-pointer lead-btn h-9 w-28 md:mt-0">
                Find URL
              </button>
            </div>
          )}
          {activeTab === "email" && (
            <div
              id="email-form"
              className="items-center justify-between block my-5 enrich-sec-form md:flex"
            >
              <input
                className="box-border w-full h-10 p-3 mr-2 border border-gray-300 rounded-sm other-box"
                type="text"
                name="name"
                placeholder="Enter email"
              />
              <button className="mt-2 text-white bg-blue-600 rounded-sm cursor-pointer lead-btn h-9 w-28 md:mt-0">
                Find Email
              </button>
            </div>
          )}
        </div>



      </div>

      <div className="flex w-full justify-center">
        <EnrichProfile/>
      </div>

    </MainLayout>
  );
};

export default EnrichPage;
