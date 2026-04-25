import { useEffect, useState, useRef } from "react";
import axios from "axios";
import MainLayout from "../../components/layout/MainLayout";
import { MdGroupAdd, MdEmail } from "react-icons/md";
import { HiBuildingOffice2 } from "react-icons/hi2";
import { HiLink } from "react-icons/hi";
import EnrichProfile from "../../components/enrich/EnrichProfile";
import API_CONFIG from "../../utils/apiConstant";
import { formatContact } from "../../utils/contactFormatter";
import Cookies from "js-cookie";

const EnrichPage = () => {
  const [activeTab, setActiveTab] = useState("lead");
  const [leadName, setLeadName] = useState("");
  const [leadDomain, setLeadDomain] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [email, setEmail] = useState("");
  const [enrichedContact, setEnrichedContact] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const suggestionRef = useRef(null);

  const BASE_URL = API_CONFIG.API_ENDPOINT;

  const clearResults = () => {
    setEnrichedContact(null);
    setError("");
    setIsLoading(false);
  };

  useEffect(() => {
    clearResults();
  }, [activeTab]);

  // Fetch company suggestions with debounce
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (companyName.length >= 2) {
        setLoadingSuggestions(true);
        try {
          const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
          const res = await axios.get(`${BASE_URL}/api/search/company-domain-suggestions?query=${companyName}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setCompanySuggestions(res.data.suggestions || []);
          setShowSuggestions(true);
        } catch (error) {
          console.error("Failed to fetch company suggestions:", error);
          setCompanySuggestions([]);
        } finally {
          setLoadingSuggestions(false);
        }
      } else {
        setCompanySuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [companyName, BASE_URL]);

  // Click outside handler to close suggestions
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const performEnrichSearch = async (params) => {
    console.log("[performEnrichSearch] Starting search with params:", params);
    setError("");
    setIsLoading(true);
    try {
      const token = localStorage.getItem("userAccessToken");
      console.log("[performEnrichSearch] Token exists:", !!token);
      console.log("[performEnrichSearch] Making request to:", `${BASE_URL}/api/search/find-leads`);
      const response = await axios.post(`${BASE_URL}/api/search/find-leads`, {}, {
        params,
        timeout: 60000, // allow up to 60s for the request (database queries can be slow)
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      });
      console.log("[performEnrichSearch] Response received:", response.status);

      if (!response.data || !Array.isArray(response.data.results)) {
        setError("Unexpected response from server");
        setEnrichedContact(null);
        return;
      }

      const first = response.data.results[0];
      if (!first) {
        setError("No results found.");
        setEnrichedContact(null);
        return;
      }

      setEnrichedContact(formatContact(first));
    } catch (err) {
      console.error("[performEnrichSearch] Error:", err);
      let message = "Something went wrong while searching";
      if (err.response?.data?.error) {
        message = err.response.data.error;
      } else if (err.code === "ECONNABORTED") {
        message = "Request timed out (60s). Please try again or narrow your search.";
      } else if (err.response?.status) {
        message = `Server responded with status ${err.response.status}`;
      } else if (err.message) {
        message = err.message;
      }
      setError(message);
      setEnrichedContact(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFindLead = async (e) => {
    e.preventDefault();
    if (!leadName && !leadDomain) {
      setError("Please provide a lead name or domain.");
      return;
    }

    // Extract domain from full URL if provided
    let cleanedDomain = leadDomain;
    if (leadDomain && leadDomain.includes('http')) {
      try {
        const url = new URL(leadDomain);
        cleanedDomain = url.hostname.replace('www.', '');
      } catch {
        // If URL parsing fails, use the original value
        cleanedDomain = leadDomain;
      }
    }

    await performEnrichSearch({
      name: leadName || undefined,
      company: cleanedDomain || undefined,
    });
  };

  const handleFindCompany = async () => {
    console.log("[handleFindCompany] companyName:", companyName);
    if (!companyName) {
      setError("Please provide a company name.");
      return;
    }
    console.log("[handleFindCompany] Calling performEnrichSearch with:", { company: companyName });
    await performEnrichSearch({ company: companyName });
  };

  const handleFindLinkedIn = async () => {
    if (!linkedinUrl) {
      setError("Please provide a LinkedIn URL.");
      return;
    }
    await performEnrichSearch({ linkedin: linkedinUrl });
  };

  const handleFindEmail = async () => {
    if (!email) {
      setError("Please provide an email address.");
      return;
    }
    await performEnrichSearch({ email });
  };

  const handleSuggestionClick = async (item) => {
    const actualValue = typeof item === 'string' ? item : item.name;
    setCompanyName(actualValue);
    setShowSuggestions(false);
    setCompanySuggestions([]);
    // Automatically trigger the search
    await performEnrichSearch({ company: actualValue });
  };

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
              onSubmit={handleFindLead}
              className="items-center justify-between my-5 enrich-sec-form md:flex"
            >
              <input
                className="box-border w-2/5 h-10 p-3 mr-2 border border-gray-300 rounded-sm lead-box"
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                type="text"
                name="name"
                placeholder="Enter lead name"
              />
              <span className="inline-flex items-center h-10 p-2 mx-2 text-lg text-gray-500 bg-gray-100 border border-gray-200 rounded-md at">
                @
              </span>
              <input
                className="box-border w-2/5 h-10 p-3 mr-2 border border-gray-300 rounded-sm lead-box"
                value={leadDomain}
                onChange={(e) => setLeadDomain(e.target.value)}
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
              className="relative items-center justify-between block my-5 enrich-sec-form md:flex"
              ref={suggestionRef}
            >
              <div className="relative w-full">
                <input
                  className="box-border w-full h-10 p-3 mr-2 border border-gray-300 rounded-md other-box"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  type="text"
                  name="name"
                  placeholder="Enter company name"
                />
                {/* Company suggestions dropdown */}
                {showSuggestions && companySuggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded shadow-lg max-h-60 overflow-y-auto">
                    {loadingSuggestions ? (
                      <div className="p-2 text-sm text-gray-500">Loading...</div>
                    ) : (
                      companySuggestions.map((item, index) => {
                        const itemName = typeof item === 'string' ? item : item.name;
                        const itemDomain = typeof item === 'object' && item.domain ? item.domain : null;
                        const capitalizedItemName = itemName.charAt(0).toUpperCase() + itemName.slice(1);
                        return (
                          <div
                            key={index}
                            className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700"
                            onClick={() => handleSuggestionClick(item)}
                          >
                            <div className="font-medium">{capitalizedItemName}</div>
                            {itemDomain && (
                              <div className="text-xs text-gray-500">{itemDomain}</div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleFindCompany}
                className="mt-2 text-white bg-blue-600 rounded-sm cursor-pointer lead-btn h-9 w-36 md:mt-0"
              >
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
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                type="text"
                name="name"
                placeholder="Enter LinkedIn URL"
              />
              <button
                type="button"
                onClick={handleFindLinkedIn}
                className="mt-2 text-white bg-blue-600 rounded-sm cursor-pointer lead-btn h-9 w-28 md:mt-0"
              >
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="text"
                name="name"
                placeholder="Enter email"
              />
              <button
                type="button"
                onClick={handleFindEmail}
                className="mt-2 text-white bg-blue-600 rounded-sm cursor-pointer lead-btn h-9 w-28 md:mt-0"
              >
                Find Email
              </button>
            </div>
          )}
        </div>



      </div>

      <div className="flex w-full justify-center">
        <div className="w-full max-w-3xl">
          {error && (
            <div className="mb-4 p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded">
              {error}
            </div>
          )}
          {isLoading && (
            <div className="mb-4 p-4 text-center text-sm text-gray-700 bg-gray-50 rounded">
              Searching, please wait...
            </div>
          )}
          {!isLoading && !enrichedContact && (
            <div className="mb-4 p-4 text-center text-sm text-gray-600 bg-gray-50 rounded">
              Enter a lookup value and click “Find” to see a lead profile.
            </div>
          )}
          {enrichedContact && (
            <EnrichProfile contact={enrichedContact} />
          )}
        </div>
      </div>

    </MainLayout>
  );
};

export default EnrichPage;
