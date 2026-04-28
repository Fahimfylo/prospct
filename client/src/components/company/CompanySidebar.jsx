import { useEffect, useState } from "react";
import axios from "axios";
import { ChevronDown, ChevronUp, Building2, ListTree, MapPin, Users, Factory, Tag, SortAsc, X } from "lucide-react";
import useStore from "../../store/store";
import API_CONFIG from "../../utils/apiConstant";
import CreateListModal from "../lists/CreateListModal";
import { employeeRange, industryList } from "../../utils/data";

const COMPANY_FILTERS = [
  { label: "New", value: "new" },
  { label: "Total", value: "total" },
  { label: "Saved", value: "saved" },
];

const FILTER_OPTIONS = [
  { label: "Lists", value: "lists", icon: <ListTree size={18} /> },
  { label: "Company", value: "company", icon: <Building2 size={18} /> },
  { label: "Location", value: "location", icon: <MapPin size={18} /> },
  { label: "Employees", value: "employees", icon: <Users size={18} /> },
  { label: "Industry", value: "industry", icon: <Factory size={18} /> },
  { label: "Keywords", value: "keywords", icon: <Tag size={18} /> },
];

const LIST_SORT_OPTIONS = [
  { label: "Most Common", value: "mostCommon" },
  { label: "Name (a-z)", value: "nameAsc" },
  { label: "Name (z-a)", value: "nameDesc" },
  { label: "Most Recent", value: "mostRecent" },
  { label: "Oldest", value: "oldest" },
];

function CompanySidebar() {
  const {
    companyFilter,
    companySearchQuery,
    companyListId,
    companyActiveFilters,
    companyCounts,
    setCompanyFilter,
    setCompanySearchQuery,
    setCompanyListId,
    addCompanyActiveFilter,
    removeCompanyActiveFilter,
    clearCompanyActiveFilters,
    setCreateNewPropertyVisible,
  } = useStore();

  const [filterValue, setFilterValue] = useState("");
  const [lists, setLists] = useState([]);
  const [activeFilter, setActiveFilter] = useState("lists");
  const [listSortBy, setListSortBy] = useState("mostCommon");
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const [isListsDropdownOpen, setIsListsDropdownOpen] = useState(false);
  const [isCreateListModalOpen, setIsCreateListModalOpen] = useState(false);

  // Company filter suggestions
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [showCompanySuggestions, setShowCompanySuggestions] = useState(false);
  const [loadingCompanySuggestions, setLoadingCompanySuggestions] = useState(false);

  // Location filter suggestions
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [showLocationSuggestions, setShowLocationSuggestions] = useState(false);
  const [loadingLocationSuggestions, setLoadingLocationSuggestions] = useState(false);

  // Keywords filter suggestions
  const [keywordsSuggestions, setKeywordsSuggestions] = useState([]);
  const [showKeywordsSuggestions, setShowKeywordsSuggestions] = useState(false);
  const [loadingKeywordsSuggestions, setLoadingKeywordsSuggestions] = useState(false);

  const BASE_URL = API_CONFIG.API_ENDPOINT;

  useEffect(() => {
    if (activeFilter !== "lists") return;
    const fetchLists = async () => {
      try {
        const res = await axios.get(`${BASE_URL}/api/list`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("userAccessToken")}`,
          },
        });
        if (res.status === 200) setLists(res.data);
      } catch (err) {
        console.error("Failed to load lists", err);
      }
    };
    fetchLists();
  }, [activeFilter, BASE_URL]);

  const selectFilter = (value) => {
    setCompanyFilter(value);
    setCompanySearchQuery("");
    // Don't clear list or active filters when switching tabs
    setFilterValue("");
  };

  const applySearchFilter = (field, value) => {
    const trimmedValue = value?.trim();
    if (!trimmedValue) {
      removeCompanyActiveFilter(field);
      return;
    }

    // Capitalize first letter for company filter
    let formattedValue = trimmedValue;
    if (field === "company") {
      formattedValue = trimmedValue.charAt(0).toUpperCase() + trimmedValue.slice(1);
    }

    // Don't clear list when applying other filters - allow cascading
    addCompanyActiveFilter(field, formattedValue);
  };

  const handleHeaderClick = (val) => {
    setActiveFilter(activeFilter === val ? null : val);
    setFilterValue("");
    setCompanySuggestions([]);
    setShowLocationSuggestions(false);
    setLocationSuggestions([]);
    setShowKeywordsSuggestions(false);
    setKeywordsSuggestions([]);
  };

  // Fetch company name/domain suggestions with debounce
  useEffect(() => {
    if (activeFilter !== "company") return;

    const timer = setTimeout(async () => {
      if (filterValue.trim().length >= 2) {
        setLoadingCompanySuggestions(true);
        try {
          const token = localStorage.getItem("userAccessToken");
          const res = await axios.get(
            `${BASE_URL}/api/search/company-domain-suggestions?query=${encodeURIComponent(filterValue.trim())}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const data = res.data.suggestions || [];
          // Sort A-Z by name
          data.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
          setCompanySuggestions(data);
          setShowCompanySuggestions(true);
        } catch (err) {
          console.error("Failed to fetch company suggestions", err);
          setCompanySuggestions([]);
        } finally {
          setLoadingCompanySuggestions(false);
        }
      } else {
        setCompanySuggestions([]);
        setShowCompanySuggestions(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [filterValue, activeFilter, BASE_URL]);

  // Fetch location suggestions (state/country) with debounce
  useEffect(() => {
    if (activeFilter !== "location") return;

    const timer = setTimeout(async () => {
      if (filterValue.trim().length >= 2) {
        setLoadingLocationSuggestions(true);
        try {
          const token = localStorage.getItem("userAccessToken");
          const res = await axios.get(
            `${BASE_URL}/api/search/city-suggestions?query=${encodeURIComponent(filterValue.trim())}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const data = res.data.suggestions || [];
          setLocationSuggestions(data);
          setShowLocationSuggestions(true);
        } catch (err) {
          console.error("Failed to fetch location suggestions", err);
          setLocationSuggestions([]);
        } finally {
          setLoadingLocationSuggestions(false);
        }
      } else {
        setLocationSuggestions([]);
        setShowLocationSuggestions(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [filterValue, activeFilter, BASE_URL]);

  // Fetch keywords suggestions with debounce
  useEffect(() => {
    if (activeFilter !== "keywords") return;

    const timer = setTimeout(async () => {
      if (filterValue.trim().length >= 2) {
        setLoadingKeywordsSuggestions(true);
        try {
          const token = localStorage.getItem("userAccessToken");
          const res = await axios.get(
            `${BASE_URL}/api/search/keywords-suggestions?query=${encodeURIComponent(filterValue.trim())}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const data = res.data.suggestions || [];
          setKeywordsSuggestions(data);
          setShowKeywordsSuggestions(true);
        } catch (err) {
          console.error("Failed to fetch keywords suggestions", err);
          setKeywordsSuggestions([]);
        } finally {
          setLoadingKeywordsSuggestions(false);
        }
      } else {
        setKeywordsSuggestions([]);
        setShowKeywordsSuggestions(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [filterValue, activeFilter, BASE_URL]);

  const handleCreateList = async (listName) => {
    try {
      const token = localStorage.getItem("userAccessToken");
      const res = await axios.post(
        `${BASE_URL}/api/list/add`,
        { name: listName },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.status === 201 || res.status === 200) {
        // Refresh the lists
        const listsRes = await axios.get(`${BASE_URL}/api/list`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (listsRes.status === 200) setLists(listsRes.data);
      }
    } catch (err) {
      console.error("Failed to create list", err);
    }
  };

  // Sort lists based on the selected sort option
  const sortedLists = [...lists].sort((a, b) => {
    switch (listSortBy) {
      case "nameAsc":
        return a.name?.localeCompare(b.name || "");
      case "nameDesc":
        return b.name?.localeCompare(a.name || "");
      case "mostRecent":
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      case "oldest":
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      case "mostCommon":
      default:
        // For most common, we could sort by the number of items in the list
        // For now, just use name as fallback
        return a.name?.localeCompare(b.name || "");
    }
  });

  return (
    <div className="w-[300px] ml-3 hidden sm:block bg-white mt-4 h-[80vh] border-r border-gray-100">
      <div className="overflow-y-auto h-full p-2 space-y-1">

        {/* Top Static Filters */}
        <div className="border border-gray-200 rounded-lg overflow-hidden mb-4">
          <div className="flex">
            {COMPANY_FILTERS.map(({ label, value }) => {
              const isActive = companyFilter === value;
              return (
                <div
                  key={value}
                  className={`font-medium py-2.5 px-4 cursor-pointer text-sm transition-colors ${isActive ? "bg-blue-50 text-blue-600" : "text-gray-700 hover:bg-gray-50"
                    }`}
                  onClick={() => selectFilter(value)}
                >
                  {label} ({companyCounts[value] || 0})
                </div>
              );
            })}
          </div>
        </div>

        {/* Collapsible Filters */}
        {FILTER_OPTIONS.map((filter) => {
          const isActive = activeFilter === filter.value;

          return (
            <div
              key={filter.value}
              className={`transition-all duration-200 mb-2 ${isActive
                  ? "border-[1.5px] border-blue-400 shadow-sm"
                  : "border border-transparent overflow-hidden"
                }`}
            >
              <div
                className={`flex items-center justify-between py-3 px-4 cursor-pointer ${isActive ? "text-blue-600 bg-white" : "text-gray-600 hover:bg-gray-50"
                  }`}
                onClick={() => handleHeaderClick(filter.value)}
              >
                <div className="flex items-center gap-3">
                  <span className={isActive ? "text-blue-500" : "text-gray-400"}>
                    {filter.icon}
                  </span>
                  <span className="font-semibold text-[15px]">{filter.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {/* Show active filter value for this specific filter */}
                  {filter.value === "lists" && companyListId && (
                    <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                      {lists.find(l => l._id === companyListId)?.name || "Selected"}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setCompanyListId(null);
                        }}
                        className="ml-1 text-blue-500 hover:text-blue-700"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  {companyActiveFilters[filter.value] && (
                    <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                      {companyActiveFilters[filter.value]}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCompanyActiveFilter(filter.value);
                        }}
                        className="ml-1 text-blue-500 hover:text-blue-700"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  {isActive ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
              </div>

              {isActive && (
                <div className="px-3 pb-4 bg-white">
                  <div className="p-3 rounded-xl border border-gray-200 bg-gray-50/50">

                    {filter.value === "lists" ? (
                      <div className="space-y-3">
                        {/* Sort Row */}
                        <div className="relative flex items-center justify-between">
                          <div
                            className="flex items-center gap-1 text-blue-600 text-xs font-semibold cursor-pointer hover:text-blue-700"
                            onClick={() => setIsCreateListModalOpen(true)}
                          >
                            <SortAsc size={14} />
                            <span>Include lists</span>
                          </div>

                          <div
                            className="flex items-center gap-1 text-blue-600 text-xs font-bold cursor-pointer"
                            onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
                          >
                            <span>{LIST_SORT_OPTIONS.find(o => o.value === listSortBy)?.label}</span>
                            <ChevronDown size={12} />
                          </div>

                          {/* The Dropdown Menu */}
                          {isSortDropdownOpen && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setIsSortDropdownOpen(false)} />
                              <div className="absolute top-full right-0 mt-1 w-48 bg-white border border-gray-300 rounded-md shadow-xl z-50 py-1">
                                <div className="px-3 py-2 text-gray-600 text-xs font-semibold border-b border-gray-200">
                                  Sort lists by...
                                </div>
                                {LIST_SORT_OPTIONS.map((option) => (
                                  <div
                                    key={option.value}
                                    onClick={() => {
                                      setListSortBy(option.value);
                                      setIsSortDropdownOpen(false);
                                    }}
                                    className={`px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 transition-colors ${listSortBy === option.value ? 'text-blue-600 font-medium bg-blue-50' : 'text-gray-700'
                                      }`}
                                  >
                                    {option.label}
                                  </div>
                                ))}
                              </div>
                            </>
                          )}
                        </div>

                        <div className="relative">
                          <input
                            placeholder="Select lists..."
                            className="w-full p-2 text-sm border border-gray-300 rounded-md bg-white focus:outline-none cursor-pointer"
                            readOnly
                            onClick={() => setIsListsDropdownOpen(!isListsDropdownOpen)}
                          />

                          {isListsDropdownOpen && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setIsListsDropdownOpen(false)} />
                              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-md shadow-xl z-50 py-1 max-h-48 overflow-y-auto">
                                {sortedLists.length === 0 ? (
                                  <p className="text-xs text-gray-500 italic px-3 py-2">No lists found.</p>
                                ) : (
                                  sortedLists.map((list) => (
                                    <div
                                      key={list._id}
                                      onClick={() => {
                                        setCompanyFilter("list");
                                        setCompanyListId(list._id);
                                        setCompanySearchQuery("");
                                        setIsListsDropdownOpen(false);
                                      }}
                                      className={`text-sm px-3 py-2 cursor-pointer hover:bg-gray-100 transition-colors ${companyListId === list._id
                                          ? "text-blue-600 bg-blue-50 font-medium"
                                          : "text-gray-700"
                                        }`}
                                    >
                                      {list.name}
                                    </div>
                                  ))
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ) : filter.value === "company" ? (
                      <div className="space-y-3 relative">
                        <div className="relative">
                          <input
                            autoFocus
                            value={filterValue}
                            onChange={(e) => setFilterValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                applySearchFilter(filter.value, filterValue);
                                setShowCompanySuggestions(false);
                              }
                            }}
                            placeholder="Search company name..."
                            className="w-full py-2 px-3 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none"
                          />

                          {showCompanySuggestions && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setShowCompanySuggestions(false)} />
                              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-md shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                {loadingCompanySuggestions ? (
                                  <div className="px-3 py-2 text-sm text-gray-500">Loading...</div>
                                ) : companySuggestions.length > 0 ? (
                                  companySuggestions.map((item, index) => (
                                    <div
                                      key={index}
                                      className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700"
                                      onClick={() => {
                                        const name = typeof item === "string" ? item : item.name;
                                        setFilterValue(name);
                                        applySearchFilter("company", name);
                                        setShowCompanySuggestions(false);
                                      }}
                                    >
                                      <div className="font-medium">
                                        {typeof item === "string" ? item : (item.name || "—")}
                                      </div>
                                      {typeof item === "object" && item.domain && (
                                        <div className="text-xs text-gray-500">{item.domain}</div>
                                      )}
                                    </div>
                                  ))
                                ) : (
                                  <div className="px-3 py-2 text-sm text-gray-500">No suggestions found</div>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ) : filter.value === "location" ? (
                      <div className="space-y-3">
                        <div className="text-sm font-semibold text-gray-700">Select region</div>
                        <div className="text-xs text-gray-500 mb-2">City / State / Country / ZIP</div>
                        <div className="relative">
                          <input
                            autoFocus
                            value={filterValue}
                            onChange={(e) => setFilterValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                applySearchFilter(filter.value, filterValue);
                                setShowLocationSuggestions(false);
                              }
                            }}
                            placeholder="Search location..."
                            className="w-full py-2 px-3 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none"
                          />

                          {showLocationSuggestions && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setShowLocationSuggestions(false)} />
                              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-md shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                {loadingLocationSuggestions ? (
                                  <div className="px-3 py-2 text-sm text-gray-500">Loading...</div>
                                ) : locationSuggestions.length > 0 ? (
                                  locationSuggestions.map((item, index) => {
                                    const itemName = typeof item === 'string' ? item : item.name;
                                    const capitalizedItemName = itemName.charAt(0).toUpperCase() + itemName.slice(1);
                                    return (
                                      <div
                                        key={index}
                                        className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700"
                                        onClick={() => {
                                          setFilterValue(capitalizedItemName);
                                          applySearchFilter("location", capitalizedItemName);
                                          setShowLocationSuggestions(false);
                                        }}
                                      >
                                        <div className="font-medium">{capitalizedItemName}</div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <div className="px-3 py-2 text-sm text-gray-500">No suggestions found</div>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ) : filter.value === "employees" ? (
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {employeeRange.map((range) => {
                          const isSelected = companyActiveFilters.employees === range;
                          return (
                            <label
                              key={range}
                              className={`flex items-center gap-2 p-2 rounded-md cursor-pointer transition-colors ${
                                isSelected ? "bg-blue-50 border border-blue-200" : "hover:bg-gray-100"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {
                                  if (isSelected) {
                                    removeCompanyActiveFilter("employees");
                                  } else {
                                    addCompanyActiveFilter("employees", range);
                                  }
                                }}
                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                              />
                              <span className={`text-sm ${isSelected ? "text-blue-700 font-medium" : "text-gray-700"}`}>
                                {range}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : filter.value === "industry" ? (
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {industryList.map((industry) => {
                          const isSelected = companyActiveFilters.industry === industry;
                          return (
                            <label
                              key={industry}
                              className={`flex items-center gap-2 p-2 rounded-md cursor-pointer transition-colors ${
                                isSelected ? "bg-blue-50 border border-blue-200" : "hover:bg-gray-100"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {
                                  if (isSelected) {
                                    removeCompanyActiveFilter("industry");
                                  } else {
                                    addCompanyActiveFilter("industry", industry);
                                  }
                                }}
                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                              />
                              <span className={`text-sm ${isSelected ? "text-blue-700 font-medium" : "text-gray-700"}`}>
                                {industry}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : filter.value === "keywords" ? (
                      <div className="space-y-3 relative">
                        <div className="relative">
                          <input
                            autoFocus
                            value={filterValue}
                            onChange={(e) => setFilterValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                applySearchFilter(filter.value, filterValue);
                                setShowKeywordsSuggestions(false);
                              }
                            }}
                            placeholder="Search keywords..."
                            className="w-full py-2 px-3 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none"
                          />

                          {showKeywordsSuggestions && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setShowKeywordsSuggestions(false)} />
                              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-md shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                {loadingKeywordsSuggestions ? (
                                  <div className="px-3 py-2 text-sm text-gray-500">Loading...</div>
                                ) : keywordsSuggestions.length > 0 ? (
                                  keywordsSuggestions.map((item, index) => (
                                    <div
                                      key={index}
                                      className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700"
                                      onClick={() => {
                                        setFilterValue(item);
                                        applySearchFilter("keywords", item);
                                        setShowKeywordsSuggestions(false);
                                      }}
                                    >
                                      <div className="font-medium">{item}</div>
                                    </div>
                                  ))
                                ) : (
                                  <div className="px-3 py-2 text-sm text-gray-500">No suggestions found</div>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <input
                          autoFocus
                          value={filterValue}
                          onChange={(e) => setFilterValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              applySearchFilter(filter.value, filterValue);
                            }
                          }}
                          placeholder={`Enter ${filter.label.toLowerCase()}...`}
                          className="w-full py-2 px-3 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <CreateListModal
        isOpen={isCreateListModalOpen}
        onClose={() => setIsCreateListModalOpen(false)}
        onCreate={handleCreateList}
      />
    </div>
  );
}

export default CompanySidebar;