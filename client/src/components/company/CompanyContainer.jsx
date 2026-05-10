import { useEffect, useMemo, useRef } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { useQuery } from "@tanstack/react-query";
import { PulseLoader } from "react-spinners";
import { getCompanyLogo } from "../../utils/logoHelper";
import { FaLinkedinIn, FaLink, FaFacebookF } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";

import Pagination from "../search/Pagination";
import EditCompanyColumns from "./EditCompanyColumns";
import CreateNewProperty from "../contact/CreateNewProperty";
import ExportContacts from "../contact/ExportContacts";
import CreateNewContact from "../contact/CreateNewContact";
import EmptyPage from "../common/EmptyPage";

import API_CONFIG from "../../utils/apiConstant";
import useStore from "../../store/store";
import { formatContact } from "../../utils/contactFormatter";

// Legal suffixes to strip for better matching
const LEGAL_SUFFIXES = [
  /\s*,?\s*inc\.?$/i,
  /\s*,?\s*llc\.?$/i,
  /\s*,?\s*ltd\.?$/i,
  /\s*,?\s*limited$/i,
  /\s*,?\s*corp\.?$/i,
  /\s*,?\s*corporation$/i,
  /\s*,?\s*co\.?$/i,
  /\s*,?\s*company$/i,
  /\s*,?\s*plc\.?$/i,
];

// Normalize company name for deduplication (matches backend)
function normalizeCompanyName(name) {
  if (!name || typeof name !== "string") return null;
  
  let normalized = name.trim();
  if (normalized === "" || normalized.toLowerCase() === "[missing]") return null;
  
  normalized = normalized.toLowerCase();
  
  // Remove legal suffixes
  LEGAL_SUFFIXES.forEach(regex => {
    normalized = normalized.replace(regex, "");
  });
  
  // Remove punctuation and standardize
  normalized = normalized
    .replace(/[.,;:'"()]/g, "")
    .replace(/\s+/g, " ")
    .replace(/&/g, "and")
    .trim();
  
  return normalized.length > 0 ? normalized : null;
}

function CompanyContainer() {
  const {
    companyFilter,
    companySearchQuery,
    companyListId,
    companyActiveFilters,
    filters,
    setFilters,
    checkedItems,
    toggleCheckedItems,
    toggleAllCheckedItems,
    setHasCompanyData,
    visibleCompanyColumns,
    setCompanyCounts,
  } = useStore();

  const page = filters?.currentPage || 1;
  const perPage = filters?.limit || 10000;

  const setPage = (newPage) => {
    setFilters("currentPage", newPage);
  };

  const BASE_URL = API_CONFIG.API_ENDPOINT;
  const prevCountsRef = useRef({ total: 0, saved: 0, new: 0 });

  // Fetch unique COMPANY counts (not contact counts) from the new endpoint
  const { data: companyCountsData } = useQuery({
    queryKey: ["companyCounts", JSON.stringify(companyActiveFilters)],
    queryFn: async () => {
      const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
      
      // Build query params from active filters
      const params = new URLSearchParams();
      Object.entries(companyActiveFilters).forEach(([key, value]) => {
        if (value && typeof value === "string") params.append(key, value);
      });

      const url = `${BASE_URL}/api/companies/counts?${params.toString()}`;
      console.log("[CompanyContainer] Fetching company counts with filters:", companyActiveFilters);
      console.log("[CompanyContainer] Request URL:", url);

      const res = await axios.get(
        url,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      console.log("[CompanyContainer] Received company counts:", res.data?.data);
      
      return res.data?.data || { total: 0, saved: 0, new: 0 };
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Update store with unique COMPANY counts when data changes
  useEffect(() => {
    if (companyCountsData) {
      const newCounts = {
        total: companyCountsData.total || 0,
        saved: companyCountsData.saved || 0,
        new: companyCountsData.new || 0,
      };

      // Only update if counts actually changed
      if (
        prevCountsRef.current.total !== newCounts.total ||
        prevCountsRef.current.saved !== newCounts.saved ||
        prevCountsRef.current.new !== newCounts.new
      ) {
        prevCountsRef.current = newCounts;
        setCompanyCounts(newCounts);
      }
    }
  }, [companyCountsData, setCompanyCounts]);

  // Function to generate a deeper shade of a color
  const shadeColor = (color, percent) => {
    let R = parseInt(color.substring(1, 3), 16);
    let G = parseInt(color.substring(3, 5), 16);
    let B = parseInt(color.substring(5, 7), 16);

    R = parseInt((R * (100 + percent)) / 100);
    G = parseInt((G * (100 + percent)) / 100);
    B = parseInt((B * (100 + percent)) / 100);

    R = R < 255 ? R : 255;
    G = G < 255 ? G : 255;
    B = B < 255 ? B : 255;

    const RR =
      R.toString(16).length === 1 ? "0" + R.toString(16) : R.toString(16);
    const GG =
      G.toString(16).length === 1 ? "0" + G.toString(16) : G.toString(16);
    const BB =
      B.toString(16).length === 1 ? "0" + B.toString(16) : B.toString(16);

    return `#${RR}${GG}${BB}`;
  };

  // Array of colors for company initials
  const colors = [
    "#EEDEBE",
    "#D8BEEE",
    "#EEC4BE",
    "#BED1EE",
    "#BEEEC6",
    "#EEBECC",
  ];

  let colorIndex = 0;

  const {
    data: response,
    isLoading,
    error,
  } = useQuery({
    queryKey: [
      "companies",
      companyFilter,
      companySearchQuery,
      companyListId,
      JSON.stringify(companyActiveFilters),
      page,
      perPage,
    ],

    queryFn: async () => {
      const token =
        localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");

      // Handle new filter values: total, saved, new, list
      const effectiveFilter = companyFilter === "total" ? "all"
        : companyFilter === "saved" ? "my"
          : companyFilter;

      // When list filter is active, use saved contacts API like /lists does
      if (effectiveFilter === "list" && companyListId) {
        const res = await axios.get(`${BASE_URL}/api/saved/list`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.status !== 200) {
          throw new Error("Failed to fetch saved contacts");
        }

        return res.data;
      }

      if (effectiveFilter === "all" || effectiveFilter === "new") {
        const postData = {
          filters: {
            // Only fetch records that have company/organization data
            hasCompany: true,
            // Fetch all companies without pagination limit
            limit: 10000,
          },
        };

        // Add sidebar filters to the request (like /search does)
        if (companyActiveFilters && Object.keys(companyActiveFilters).length > 0) {
          Object.entries(companyActiveFilters).forEach(([field, value]) => {
            // Map sidebar filter names to API field names
            const apiField = (() => {
              switch (field?.toLowerCase()) {
                case "company":
                case "name":
                  return "organizationName";
                case "domain":
                  return "organizationDomain";
                case "location":
                  return "location";
                case "industry":
                  return "industry";
                case "employees":
                  return "employeeRange";
                case "keywords":
                  return "keywords";
                default:
                  return field;
              }
            })();

            // Add as array (like /search expects)
            postData.filters[apiField] = [value];
          });
        }

        const res = await axios.post(
          `${BASE_URL}/api/search`,
          postData,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        if (res.status !== 200) {
          throw new Error("Failed to fetch companies");
        }

        return res.data;
      }

      const res = await axios.get(`${BASE_URL}/api/saved/list`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status !== 200) {
        throw new Error("Failed to fetch saved contacts");
      }

      return res.data;
    },

    select: (data) => {
      // Extract and format companies at query level for better performance
      let items = [];
      if (Array.isArray(data?.results)) items = data.results;
      else if (Array.isArray(data)) items = data;
      else if (Array.isArray(data?.data)) items = data.data;

      return {
        ...data,
        results: items
      };
    },

    staleTime: 15 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    keepPreviousData: true,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  // Query to get accurate unique companies count from database
  const { data: companiesCount, error: companiesCountError } = useQuery({
    queryKey: ["companiesCount", JSON.stringify(companyActiveFilters)],
    queryFn: async () => {
      const token =
        localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");

      const filters = {};
      if (companyActiveFilters.company) filters.organizationName = companyActiveFilters.company;
      if (companyActiveFilters.industry) filters.industry = companyActiveFilters.industry;
      if (companyActiveFilters.location) filters.location = companyActiveFilters.location;

      try {
        const res = await axios.post(
          `${BASE_URL}/api/search/companies-count`,
          { filters },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        console.log("[Companies Count] API response:", res.data);
        return res.data;
      } catch (err) {
        console.error("[Companies Count] API error:", err?.response?.data || err.message);
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Debug: Log query state
  useEffect(() => {
    console.log("[Companies Count] Query state:", { companiesCount, companiesCountError, companyFilter });
  }, [companiesCount, companiesCountError, companyFilter]);

  const savedItems = response?.results || [];
  console.log("[CompanyContainer] API Response:", response);
  console.log("[CompanyContainer] Response results:", response?.results);
  console.log("[CompanyContainer] Response length:", response?.results?.length);

  // Combine formatting and filtering into one useMemo for better performance
  const filteredCompanies = useMemo(() => {
    const afterFormat = savedItems
      .map((saved) => {
        // Use contactData from SavedContacts instead of contactId
        const raw = saved?.contactData || saved?.contactId || saved?.itemId || saved?._source || saved;

        const formatted = raw ? formatContact(raw) : null;
        if (!formatted) return null;

        // For "my" filter, only show companies (records with organization_name)
        if (companyFilter === "my") {
          const source = raw._source || raw;
          if (!source.organization_name) return null;
        }

        const listIdsRaw =
          saved?.listIds ||
          (saved?.listId ? [saved.listId] : []) ||
          (Array.isArray(saved?.list)
            ? saved.list
            : saved?.list
              ? [saved.list]
              : []);

        const listIds = Array.isArray(listIdsRaw)
          ? listIdsRaw.map((id) => String(id))
          : [];

        return {
          ...formatted,
          is_saved: companyFilter === "all" ? Boolean(saved?.is_saved) : true,
          listIds,
        };
      })
      .filter(Boolean);

    const afterFilter = afterFormat.filter((company) => {
      // If list filter is active, handle it separately
      if (companyFilter === "list" && companyListId) {
        if (company.listIds && Array.isArray(company.listIds)) {
          if (!company.listIds.includes(String(companyListId))) return false;
        }
      }

      // Apply sidebar filters (company, location, industry, etc.) when in list mode
      if (companyActiveFilters && Object.keys(companyActiveFilters).length > 0) {
        for (const [field, value] of Object.entries(companyActiveFilters)) {
          if (!value) continue;

          // Handle employees filter specially (returns boolean)
          if (field?.toLowerCase() === "employees") {
            const employeeCount = parseInt(company.employees, 10) || 0;
            const rangeStr = value?.toString().trim() || '';
            let matches = false;

            if (rangeStr.includes('and more')) {
              const min = parseInt(rangeStr.replace(/\D/g, ''), 10);
              matches = employeeCount >= min;
            } else if (rangeStr.includes('-')) {
              const [minStr, maxStr] = rangeStr.split('-').map(s => s.trim());
              const min = parseInt(minStr, 10) || 0;
              const max = parseInt(maxStr, 10) || Number.MAX_SAFE_INTEGER;
              matches = employeeCount >= min && employeeCount <= max;
            } else {
              matches = String(company.employees).toLowerCase().includes(rangeStr.toLowerCase());
            }

            if (!matches) return false;
            continue;
          }

          const fieldValue = (() => {
            switch (field?.toLowerCase()) {
              case "company":
              case "name":
                return company.company || company.organization_name;
              case "domain":
                return company.organizationWebsite;
              case "location":
                return [
                  company.location,
                  company._locationCity,
                  company._locationState,
                  company._locationCountry,
                  company._locationPostalCode,
                  company._locationCityWithStateOrCountry,
                  company._locationStateWithCountry,
                ].filter(Boolean).join(' ');
              case "industry":
                return company.industry;
              case "keywords":
                return company.keywords;
              default:
                return company[field];
            }
          })();

          // Case-insensitive partial match
          if (fieldValue && typeof fieldValue === 'string') {
            if (!fieldValue.toLowerCase().includes(value.toLowerCase())) {
              return false;
            }
          } else if (fieldValue && Array.isArray(fieldValue)) {
            if (!fieldValue.some(v => String(v).toLowerCase().includes(value.toLowerCase()))) {
              return false;
            }
          } else {
            return false;
          }
        }
      }

      // Apply tab filter (Total/Saved/New)
      switch (companyFilter) {
        case "all":
        case "total":
          break;
        case "my":
        case "saved":
          if (!company.is_saved) return false;
          break;
        case "new":
          if (company.is_saved) return false;
          break;
        default:
          break;
      }

      return true;
    });

    // Deduplicate companies using normalized company name
    // This matches the backend normalization for consistent deduplication
    const seenCompanies = new Set();
    const deduplicated = afterFilter.filter((company, index) => {
      // Use company_name for deduplication - check multiple possible fields
      const orgName = company.company || company.company_name || company.organization_name || company.organization;
      console.log(`[Deduplication] Company ${index}:`, orgName);
      
      if (!orgName || typeof orgName !== "string") {
        console.log(`[Deduplication] Company ${index} filtered - no valid name:`, orgName);
        return false;
      }
      
      // Apply full normalization (strips legal suffixes, punctuation, etc.)
      const normalized = normalizeCompanyName(orgName);
      console.log(`[Deduplication] Company ${index} normalized:`, normalized);
      
      if (!normalized) {
        console.log(`[Deduplication] Company ${index} filtered - no normalized name`);
        return false;
      }
      
      if (seenCompanies.has(normalized)) {
        console.log(`[Deduplication] Company ${index} filtered - duplicate:`, normalized);
        return false;
      }
      
      seenCompanies.add(normalized);
      console.log(`[Deduplication] Company ${index} kept:`, normalized);
      return true;
    });

    console.log("[Deduplication] Unique companies after normalization:", deduplicated.length);
    console.log("[Deduplication] After filter length:", afterFilter.length);
    console.log("[Deduplication] Sample company:", afterFilter[0]);
    console.log("[Deduplication] Sample company fields:", Object.keys(afterFilter[0] || {}));
    return deduplicated;
  }, [savedItems, companyFilter, companySearchQuery, companyListId, companyActiveFilters]);

  // Remove completeness sorting for better performance
  const optimizedCompanies = filteredCompanies;

<<<<<<< HEAD
  // Use unique company counts from the new API endpoint (not contact counts)
  const totalUniqueCompanies = companyCountsData?.total ?? optimizedCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalUniqueCompanies / perPage));
=======
  const totalItems = optimizedCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
>>>>>>> 0e17bf0 (companies fixed)

  const paginatedCompanies =
    companyFilter === "all" || companyFilter === "total"
      ? optimizedCompanies
      : optimizedCompanies.slice((page - 1) * perPage, page * perPage);

  const isCompanyEmpty = !isLoading && !error && paginatedCompanies.length === 0;

  const allChecked =
    paginatedCompanies.length > 0 &&
    paginatedCompanies.every((company) =>
      checkedItems.some((item) => item._id === company._id),
    );

  // Column definitions for companies table
  const columnDefinitions = {
    "Name": { key: "company", label: "Name", width: "380px" },
    "Links": { key: "links", label: "Links", width: "220px" },
    "Industry": { key: "industry", label: "Industry", width: "300px" },
    "Keywords": { key: "keywords", label: "Keywords", width: "380px" },
    "Employees": { key: "employees", label: "Employees", width: "220px" },
    "Headquarters": { key: "location", label: "Headquarters", width: "320px" },
  };

  // Get visible column definitions
  const visibleColumnDefs = visibleCompanyColumns
    .map(col => columnDefinitions[col])
    .filter(Boolean);

  const handleToggleRow = (company) => {
    toggleCheckedItems(company);
  };

  useEffect(() => {
    setFilters("currentPage", 1);
  }, [companyFilter, companySearchQuery, companyListId, companyActiveFilters, setFilters]);

  // Update store with data availability
  useEffect(() => {
    if (!isLoading && response !== undefined) {
      setHasCompanyData(savedItems.length > 0);
    }
  }, [isLoading, response, savedItems, setHasCompanyData]);

<<<<<<< HEAD
  const paginationData = useMemo(() => {
    // Use unique company counts from the new API endpoint
    const totalCount = companyCountsData?.total ?? optimizedCompanies.length;
    const savedCount = optimizedCompanies.filter((c) => c.is_saved).length;
    const newCount = Math.max(0, totalCount - savedCount);

    return {
      total: totalCount,
      saved: savedCount,
      new: newCount,
    };
  }, [optimizedCompanies, companyCountsData]);

  // Company counts now come from the dedicated /api/companies/counts endpoint
  // which returns unique company counts (not contact counts)
  // See the useQuery hook above for "companyCounts"
=======
  // Update store with counts from accurate companies count API
  useEffect(() => {
    // Use the accurate count from the database query
    if (companiesCount) {
      const newCounts = {
        total: companiesCount.total || 0,
        saved: companiesCount.saved || 0,
        new: companiesCount.new || 0,
      };

      console.log("[Counts Effect] Setting company counts:", newCounts);
      prevCountsRef.current = newCounts;
      setCompanyCounts(newCounts);
    }
  }, [companiesCount, setCompanyCounts]);
>>>>>>> 0e17bf0 (companies fixed)

  if (isCompanyEmpty) {
    return (
      <div className="mx-4 w-full py-10 h-full overflow-y-hidden">
        <EmptyPage
          title="No companies to display"
          description="No saved companies match your filter criteria. Please adjust filters or add new companies."
        />
      </div>
    );
  }

  const handleSelectPage = () => {
    if (allChecked) {
      // Deselect all on current page
      const pageIds = new Set(paginatedCompanies.map(c => c._id));
      const remaining = checkedItems.filter(item => !pageIds.has(item._id));
      toggleAllCheckedItems(remaining);
    } else {
      // Select all on current page
      const newSelections = paginatedCompanies.filter(company =>
        !checkedItems.some(item => item._id === company._id)
      );
      toggleAllCheckedItems([...checkedItems, ...newSelections]);
    }
  };

  return (
    <div className="mx-4 w-full py-4 h-full flex flex-col overflow-hidden">
      {/* Topbar with Select Page button */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-3">
          {/* Select Page Toggle Button */}
          <button
            onClick={handleSelectPage}
            className={`cursor-pointer py-1.5 px-3 flex items-center border rounded-sm font-medium text-sm transition-colors
              ${allChecked
                ? "border-blue-500 text-blue-500 bg-blue-50"
                : "border-gray-300 hover:border-blue-500 hover:text-blue-500 bg-white"
              }`}
          >
            {allChecked ? "Deselect Page" : "Select Page"}
          </button>

          {/* Selected count display */}
          {checkedItems.length > 0 && (
            <span className="text-sm font-medium text-blue-600">
              {checkedItems.length} Selected
            </span>
          )}
        </div>
      </div>

<<<<<<< HEAD
      <div className="overflow-x-auto border border-gray-300 relative flex-1 overflow-y-auto bg-white shadow-sm">
=======
      <div className="overflow-x-auto border border-gray-300 relative h-[calc(100vh-220px)] overflow-y-auto bg-white shadow-sm">
>>>>>>> 0e17bf0 (companies fixed)
        <table className="min-w-full text-left text-gray-800 table-fixed" style={{ borderCollapse: "separate", borderSpacing: "0" }}>
          <thead
            className="text-xs bg-white border-b sticky top-0 z-30"
          >
            <tr className="bg-gray-50">
              <th className="w-12 py-3 px-3 text-center border-b">
                {/* Checkbox removed - use Select Page button above */}
              </th>

              {visibleColumnDefs.map((col, index) => (
                <th
                  key={col.key}
                  className={`py-3 px-5 text-start font-semibold text-gray-600 ${col.width} ${index === 0 ? 'sticky left-0 bg-gray-50 z-40 border-b border-gray-200' : 'border-b border-gray-200'}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-200">
            {isLoading && (
              <tr>
                <td colSpan={visibleColumnDefs.length + 1} className="py-12 text-center">
                  <div className="flex flex-col items-center justify-center space-y-4">
                    <PulseLoader color="#123abc" size={12} />
                    <span className="text-gray-500 font-medium">Loading companies...</span>
                  </div>
                </td>
              </tr>
            )}

            {error && (
              <tr>
                <td colSpan={visibleColumnDefs.length + 1} className="text-center py-12 text-red-600 font-medium">
                  Error loading companies
                </td>
              </tr>
            )}

            {!isLoading && !error && paginatedCompanies.length === 0 && (
              <tr>
                <td colSpan={visibleColumnDefs.length + 1} className="text-center py-12 text-gray-500 font-medium">
                  No companies to display
                </td>
              </tr>
            )}

            {paginatedCompanies.map((company) => {
              const isChecked = checkedItems.some(
                (item) => item._id === company._id,
              );

              const randomColor = colors[colorIndex];
              if (colorIndex < 5) {
                colorIndex++;
              } else {
                colorIndex = 0;
              }
              const textColor = shadeColor(randomColor, -90);
              const companyInitials = company.company?.substring(0, 2).toUpperCase() ?? "??";
              const logoUrl = getCompanyLogo(company.organizationWebsite);

              return (
                <tr key={company._id} className="text-sm hover:bg-gray-50 transition-colors">
                  <td className="text-center py-4 px-5 border-b border-gray-200">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleRow(company)}
                    />
                  </td>

                  {visibleColumnDefs.map((col, index) => (
                    <td
                      key={col.key}
                      className={`py-4 px-5 border-b border-gray-200 ${index === 0 ? 'sticky left-0 bg-white z-20 border-b border-gray-200' : ''}`}
                    >
                      {col.key === "company" ? (
                        <div className="flex items-center">
                          <div className="relative w-8 h-8 flex-shrink-0">
                            {logoUrl && (
                              <img
                                src={logoUrl}
                                alt={`${company.company} logo`}
                                className="absolute inset-0 w-full h-full object-contain rounded-md bg-white"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                  e.currentTarget.nextElementSibling.style.display = "flex";
                                }}
                              />
                            )}
                            <div
                              className="flex items-center justify-center w-full h-full text-xs text-white rounded-md"
                              style={{
                                backgroundColor: randomColor,
                                color: textColor,
                                display: logoUrl ? "none" : "flex",
                              }}
                            >
                              {companyInitials}
                            </div>
                          </div>
                          <span className="ml-2 truncate">
                            {company.company && company.company.length > 8 ? company.company.substring(0, 8) + '...' : (company.company || "—")}
                          </span>
                        </div>
                      ) : col.key === "links" ? (
                        <div className="flex items-center gap-2">
                          {company.organizationWebsite && (
                            <a
                              href={company.organizationWebsite}
                              onClick={(e) => e.stopPropagation()}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={company.organizationWebsite}
                            >
                              <FaLink
                                size={17}
                                className="text-gray-400 transition-colors hover:text-blue-500"
                              />
                            </a>
                          )}
                          {company.organizationLinkedin && (
                            <a
                              href={company.organizationLinkedin}
                              onClick={(e) => e.stopPropagation()}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={company.organizationLinkedin}
                            >
                              <FaLinkedinIn
                                size={19}
                                className="text-gray-400 transition-colors hover:text-blue-500"
                              />
                            </a>
                          )}
                          {company.organizationFacebook && (
                            <a
                              href={company.organizationFacebook}
                              onClick={(e) => e.stopPropagation()}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={company.organizationFacebook}
                            >
                              <FaFacebookF
                                size={17}
                                className="text-gray-400 transition-colors hover:text-blue-500"
                              />
                            </a>
                          )}
                          {company.organizationTwitter && (
                            <a
                              href={company.organizationTwitter}
                              onClick={(e) => e.stopPropagation()}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={company.organizationTwitter}
                            >
                              <FaXTwitter
                                size={17}
                                className="text-gray-400 transition-colors hover:text-blue-500"
                              />
                            </a>
                          )}
                        </div>
                      ) : col.key === "keywords" ? (
                        <span className="truncate">
                          {company[col.key] ? (() => {
                            const words = company[col.key].split(',').map(w => w.trim());
                            const truncatedWords = words.slice(0, 2).map(w => w.length > 15 ? w.substring(0, 15) + '...' : w);
                            return truncatedWords.join(', ') + (words.length > 2 ? '...' : '');
                          })() : "—"}
                        </span>
                      ) : col.isDate ? (
                        company[col.key]
                          ? new Date(company[col.key]).toLocaleString()
                          : "—"
                      ) : (
                        <span className="truncate">{company[col.key] || "—"}</span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalItems > 0 && (
        <Pagination
          data={{
            total: totalItems,
            saved: optimizedCompanies.filter((c) => c.is_saved).length,
            new: Math.max(0, totalItems - optimizedCompanies.filter((c) => c.is_saved).length),
          }}
        />
      )}

      <EditCompanyColumns />
      <CreateNewProperty />
      <ExportContacts />
      <CreateNewContact />
    </div>
  );
}

export default CompanyContainer;
