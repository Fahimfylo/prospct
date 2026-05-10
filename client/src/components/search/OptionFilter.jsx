import { ChevronDown, ChevronUp, CircleOff, X, Plus } from "lucide-react";

import { useState, useEffect, useRef } from "react";

import PropTypes from "prop-types";

import FoundedYearFilter from "./FoundedYearFilter";

import axios from "axios";

import Cookies from "js-cookie";

import API_CONFIG from "../../utils/apiConstant";

import { getCompanyLogo } from "../../utils/logoHelper";



const BASE_URL = API_CONFIG.API_ENDPOINT;



const OptionFilter = ({

  includedOptions,

  excludedOptions,

  visibleSection,

  hasSearch,

  searchInput,

  onSearchInputChange,

  onSearchInputKeyPress,

  onSearchTrigger,

  isDataLoading,

  onToggleVisibility,

  onClearAllOptions,

  onHandleCheckboxChange,

  onSelectExcludeOptions,

  optionsList,

  icon: Icon,

  label,

  optionType,

  hasYearFilter = false,

  hasSubFilter = false,

  subFilterType,

  subFilterLabel,

  subFilterPlaceholder,

  onSubFilterChange,

  subFilterValue,

}) => {

  const [citySuggestions, setCitySuggestions] = useState([]);

  const [companyDomainSuggestions, setCompanyDomainSuggestions] = useState([]);

  const [keywordSuggestions, setKeywordSuggestions] = useState([]);

  const [industrySuggestions, setIndustrySuggestions] = useState([]);

  const [showSuggestions, setShowSuggestions] = useState(false);

<<<<<<< HEAD
  const [showSubFilterSuggestions, setShowSubFilterSuggestions] = useState(false);

  const [loadingSubFilter, setLoadingSubFilter] = useState(false);

  const [subFilterSuggestions, setSubFilterSuggestions] = useState([]);
=======
  // Keyword search within Industry filter
  const [industryKeywordInput, setIndustryKeywordInput] = useState("");
  const [industryKeywordSuggestions, setIndustryKeywordSuggestions] = useState([]);
  const [showIndustryKeywordSuggestions, setShowIndustryKeywordSuggestions] = useState(false);
  const [loadingIndustryKeywordSuggestions, setLoadingIndustryKeywordSuggestions] = useState(false);
>>>>>>> 0e17bf0 (companies fixed)

  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const suggestionRef = useRef(null);



  const getCount = () => {

    if (optionType === "foundedYear") {

      return includedOptions[optionType]?.minYear ||

        includedOptions[optionType]?.maxYear

        ? 1

        : 0;

    }

    return includedOptions[optionType]?.length;

  };



  const filterItems = optionsList

    .filter((item) => item.toLowerCase().startsWith(searchInput.toLowerCase()))

    .filter((item) => {
      // Apply keyword sub-filter for industry
      if (optionType === "industry" && hasSubFilter && subFilterValue) {
        return item.toLowerCase().includes(subFilterValue.toLowerCase());
      }
      return true;
    })

    .filter(

      (item) =>

        !includedOptions[optionType].includes(item) &&

        !excludedOptions[optionType].includes(item)

    );



  const handleItemSelect = (item) => {

    console.log(optionType, item);

    onHandleCheckboxChange(optionType, item);

  };



  const handleExcludeItemSelect = (item) => {

    handleItemSelect(item);

    onSelectExcludeOptions(optionType, item);

  };



  const handleRemoveExcludeItem = (item) => {

    onSelectExcludeOptions(optionType, item);

  };



  const [isActive, setIsActive] = useState(false);

  const divRef = useRef(null);



  const handleClick = () => {

    setIsActive(!isActive);

    onToggleVisibility(optionType);

  };



  const handleClickOutside = (event) => {

    if (divRef.current && !divRef.current.contains(event.target)) {

      setIsActive(false);

    }

  };



  useEffect(() => {

    document.addEventListener("mousedown", handleClickOutside);

    return () => {

      document.removeEventListener("mousedown", handleClickOutside);

    };

  }, []);



  // Separate state for industry suggestions
  const [showIndustrySuggestions, setShowIndustrySuggestions] = useState(false);
  const [loadingIndustrySuggestions, setLoadingIndustrySuggestions] = useState(false);

  // Fetch city, company domain or keyword suggestions with debounce (NOT industry)

  useEffect(() => {

    if (optionType === "city" || optionType === "organizationName" || optionType === "keywords") {

      const timer = setTimeout(async () => {

        if (searchInput.length >= 2) {

          setLoadingSuggestions(true);

          try {

            const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");

            let endpoint = "";

            if (optionType === "city") endpoint = "/api/search/city-suggestions";

            else if (optionType === "organizationName") endpoint = "/api/search/company-domain-suggestions";

            else if (optionType === "keywords") endpoint = "/api/search/keywords-suggestions";



            const res = await axios.get(`${BASE_URL}${endpoint}?query=${searchInput}`, {

              headers: { Authorization: `Bearer ${token}` },

            });



            if (optionType === "city") {

              setCitySuggestions(res.data.suggestions || []);

            } else if (optionType === "organizationName") {

              setCompanyDomainSuggestions(res.data.suggestions || []);

            } else if (optionType === "keywords") {

              setKeywordSuggestions(res.data.suggestions || []);

            }

            setShowSuggestions(true);

          } catch (error) {

            console.error(`Failed to fetch ${optionType} suggestions:`, error);

            if (optionType === "city") setCitySuggestions([]);

            else if (optionType === "organizationName") setCompanyDomainSuggestions([]);

            else if (optionType === "keywords") setKeywordSuggestions([]);

          } finally {

            setLoadingSuggestions(false);

          }

        } else {

          if (optionType === "city") setCitySuggestions([]);

          else if (optionType === "organizationName") setCompanyDomainSuggestions([]);

          else if (optionType === "keywords") setKeywordSuggestions([]);

          setShowSuggestions(false);

        }

      }, 300);



      return () => clearTimeout(timer);

    }

  }, [searchInput, optionType, visibleSection]);

  // Fetch industry suggestions separately
  useEffect(() => {
    if (optionType === "industry" && searchInput.length >= 2) {
      const timer = setTimeout(async () => {
        setLoadingIndustrySuggestions(true);
        try {
          const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
          const res = await axios.get(`${BASE_URL}/api/search/industry-suggestions?query=${searchInput}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setIndustrySuggestions(res.data.suggestions || []);
          setShowIndustrySuggestions(true);
          // Hide keyword suggestions when industry is being typed
          setShowIndustryKeywordSuggestions(false);
        } catch (error) {
          console.error("Failed to fetch industry suggestions:", error);
          setIndustrySuggestions([]);
        } finally {
          setLoadingIndustrySuggestions(false);
        }
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setIndustrySuggestions([]);
      setShowIndustrySuggestions(false);
    }
  }, [searchInput, optionType]);



  const handleSuggestionClick = (value) => {

    const actualValue = typeof value === 'string' ? value : value.name;

    // Add the item to the selected options

    onHandleCheckboxChange(optionType, actualValue);

    setShowSuggestions(false);

    // Also close industry suggestions if industry type
    if (optionType === "industry") {
      setShowIndustrySuggestions(false);
    }

    if (optionType === "city") {

      setCitySuggestions([]);

    } else if (optionType === "organizationName") {

      setCompanyDomainSuggestions([]);

    } else if (optionType === "keywords") {

      setKeywordSuggestions([]);

    } else if (optionType === "industry") {

      setIndustrySuggestions([]);

    }

    // Clear the search input

    onSearchInputChange({ target: { value: '' } });

  };

  // Handle keyword suggestion click for Industry filter
  const handleIndustryKeywordSuggestionClick = (value) => {
    onHandleCheckboxChange("keywords", value);
    setIndustryKeywordInput("");
    setIndustryKeywordSuggestions([]);
    setShowIndustryKeywordSuggestions(false);
  };

  // Fetch keyword suggestions for Industry filter - completely separate
  useEffect(() => {
    if (optionType === "industry" && industryKeywordInput.length >= 2) {
      const timer = setTimeout(async () => {
        setLoadingIndustryKeywordSuggestions(true);
        try {
          const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
          const res = await axios.get(`${BASE_URL}/api/search/keywords-suggestions?query=${industryKeywordInput}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setIndustryKeywordSuggestions(res.data.suggestions || []);
          setShowIndustryKeywordSuggestions(true);
          // Hide industry suggestions when keyword is being typed
          setShowIndustrySuggestions(false);
        } catch (error) {
          console.error("Failed to fetch keyword suggestions:", error);
          setIndustryKeywordSuggestions([]);
        } finally {
          setLoadingIndustryKeywordSuggestions(false);
        }
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setIndustryKeywordSuggestions([]);
      setShowIndustryKeywordSuggestions(false);
    }
  }, [industryKeywordInput, optionType]);



  const renderFoundedYearFilter = () => {

    if (

      optionType !== "foundedYear" ||

      (!includedOptions[optionType]?.minYear &&

        !includedOptions[optionType]?.maxYear)

    ) {

      return null;

    }



    const minYear = includedOptions[optionType].minYear;

    const maxYear = includedOptions[optionType].maxYear;

    let displayText = "";



    if (minYear && maxYear) {

      displayText = `${minYear} - ${maxYear}`;

    } else if (minYear) {

      displayText = `> ${minYear}`;

    } else if (maxYear) {

      displayText = `< ${maxYear}`;

    }



    return (

      <div className="pb-4 pl-4 text-xs font-normal bg-white included">

        <div className="flex flex-wrap">

          <div className="flex items-center p-1 mb-2 mr-2 font-medium text-white bg-blue-400 rounded-sm">

            <span>{displayText}</span>

            <X

              size={13}

              className="ml-1 cursor-pointer"

              onClick={() => {

                handleItemSelect({

                  minYear: null,

                  maxYear: null,

                });

                onToggleVisibility(optionType);

              }}

            />

          </div>

        </div>

      </div>

    );

  };



  return (

    <div className="group">

      <div className="border border-gray-100">

        <div

          ref={divRef}

          className={`filter-option flex justify-between items-center p-3 text-[14px] group-hover:text-blue-500 transition-colors delay-75 bg-white rounded cursor-pointer ${isActive ? "text-blue-500" : " text-gray-800"

            }`}

          onClick={handleClick}

        >

          <span className="flex items-center">

            <Icon

              size={17}

              className={`mr-4  group-hover:text-blue-500 transition-colors delay-75 ${isActive ? "text-blue-500" : " text-gray-500"

                }`}

            />

            {label}

          </span>

          <div className="flex">

            {getCount() > 0 && (

              <span className="h-5 mr-2 text-gray-500 border border-gray-300 rounded-sm counter-country">

                <span className="flex items-center ml-1">

                  <span className="text-[12px]">{getCount()}</span>

                  <X

                    size={14}

                    className="ml-1 cursor-pointer"

                    onClick={() => onClearAllOptions(optionType)}

                  />

                </span>

              </span>

            )}

            {visibleSection === optionType ? (

              <ChevronUp

                size={18}

                className="transition duration-200 rounded-full group-hover:bg-blue-50 group-hover:text-blue-600"

              />

            ) : (

              <ChevronDown

                size={18}

                className="transition duration-200 rounded-full group-hover:bg-blue-50 group-hover:text-blue-600"

              />

            )}

          </div>

        </div>



        {/* Render founded year filter */}

        {renderFoundedYearFilter()}



        {/* Render regular filters */}

        {includedOptions[optionType]?.length > 0 &&

          optionType !== "foundedYear" && (

            <div className="pb-4 pl-4 text-xs font-normal bg-white included">

              <div className="mb-2">Included:</div>

              <div className="flex flex-wrap">

                {includedOptions[optionType].map((option) => (

                  <div

                    key={option}

                    className="flex items-center p-1 mb-2 mr-2 font-medium text-white bg-blue-400 rounded-sm"

                  >

                    <span>{option}</span>

                    <CircleOff

                      size={13}

                      className="ml-1 cursor-pointer"

                      onClick={() => handleExcludeItemSelect(option)}

                    />

                    <X

                      size={13}

                      className="ml-1 cursor-pointer"

                      onClick={() => {

                        handleItemSelect(option);

                        onToggleVisibility(optionType);

                      }}

                    />

                  </div>

                ))}

              </div>

            </div>

          )}



        {excludedOptions[optionType]?.length > 0 && (

          <div className="pb-4 pl-4 text-xs font-normal bg-white excluded">

            <div className="mb-2">Excluded:</div>

            <div className="flex flex-wrap">

              {excludedOptions[optionType].map((option) => (

                <div

                  key={option}

                  className="flex items-center p-1 mb-2 mr-2 font-medium text-white bg-red-400 rounded-sm"

                >

                  <span>{option}</span>

                  <Plus

                    size={13}

                    className="ml-1 cursor-pointer"

                    onClick={() => handleExcludeItemSelect(option)}

                  />

                  <X

                    size={13}

                    className="ml-1 cursor-pointer"

                    onClick={() => {

                      handleRemoveExcludeItem(option);

                      onToggleVisibility(optionType);

                    }}

                  />

                </div>

              ))}

            </div>

          </div>

        )}



        {visibleSection === optionType && (

          <div

            id={`lead-${optionType}-results`}

            className="p-4 bg-white border shadow-md search-results left-7"

          >

            {hasSearch && (

              <div className="mb-2 search-bar relative">

                <div className="flex items-center gap-2">

                  <input

                    className="w-full p-1 text-sm font-normal border border-gray-300 rounded shadow-sm search-bar-input focus:outline-1 focus:outline-blue-300"

                    type="text"

                    placeholder={`Add ${label}`}

                    value={searchInput}

                    onChange={(e) => onSearchInputChange(e)}

                    onKeyDown={(e) => onSearchInputKeyPress(e, optionType)}

                  />

                  {(optionType === "city" || optionType === "zip") && (

                    <button

                      onClick={onSearchTrigger}

                      disabled={isDataLoading}

                      className="px-3 py-[5px] text-[13px] text-white bg-blue-500 rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex flex-shrink-0 items-center transition-colors"

                    >

                      {isDataLoading && visibleSection === optionType ? (

                        <span className="w-3.5 h-3.5 mr-1.5 border-2 border-white rounded-full border-t-transparent animate-spin inline-block"></span>

                      ) : null}

                      Process

                    </button>

                  )}

                </div>

                {/* Sub-filter for Industry with Keywords */}
                {hasSubFilter && optionType === "industry" && (
                  <div className="mt-3">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-semibold text-gray-700">{subFilterLabel}</span>
                    </div>
                    <div className="relative flex items-center gap-2">
                      <input
                        type="text"
                        className="w-full p-1 text-sm font-normal border border-gray-300 rounded shadow-sm search-bar-input focus:outline-1 focus:outline-blue-300"
                        placeholder={subFilterPlaceholder}
                        value={subFilterValue || ""}
                        onChange={(e) => onSubFilterChange && onSubFilterChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            onSubFilterChange && onSubFilterChange(e.target.value);
                            setShowSubFilterSuggestions(false);
                          }
                        }}
                      />
                      <button
                        onClick={() => {
                          if (subFilterValue) {
                            onSubFilterChange && onSubFilterChange(subFilterValue);
                            setShowSubFilterSuggestions(false);
                          }
                        }}
                        disabled={isDataLoading || !subFilterValue}
                        className="px-3 py-[5px] text-[13px] text-white bg-blue-500 rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex flex-shrink-0 items-center transition-colors"
                      >
                        Search
                      </button>
                    </div>
                  </div>
                )}

                {/* City/Company Domain/Keywords suggestions dropdown */}

                {(optionType === "city" || optionType === "organizationName" || optionType === "keywords") && showSuggestions && (

                  <div

                    ref={suggestionRef}

                    className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded shadow-lg max-h-60 overflow-y-auto"

                  >

                    {loadingSuggestions ? (

                      <div className="p-2 text-sm text-gray-500">Loading...</div>

                    ) : (

                      (optionType === "city" ? citySuggestions : optionType === "organizationName" ? companyDomainSuggestions : keywordSuggestions).length > 0 ? (

                        (optionType === "city" ? citySuggestions : optionType === "organizationName" ? companyDomainSuggestions : keywordSuggestions).map((item, index) => {

                          const itemName = typeof item === 'string' ? item : item.name;

                          const itemDomain = typeof item === 'object' && item.domain ? item.domain : null;

                          const capitalizedItemName = itemName.charAt(0).toUpperCase() + itemName.slice(1);



                          // For company suggestions, show logo

                          if (optionType === "organizationName") {

                            const logoUrl = itemDomain ? getCompanyLogo(itemDomain) : null;

                            const initials = itemName ? itemName.substring(0, 2).toUpperCase() : "??";

                            return (

                              <div

                                key={index}

                                className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700 flex items-center gap-3"

                                onClick={() => handleSuggestionClick(item)}

                              >

                                {/* Company Logo */}

                                <div className="relative w-8 h-8 flex-shrink-0">

                                  {logoUrl && (

                                    <img

                                      src={logoUrl}

                                      alt={`${itemName} logo`}

                                      className="w-full h-full object-contain rounded bg-white border border-gray-100"

                                      onError={(e) => {

                                        e.currentTarget.style.display = "none";

                                      }}

                                    />

                                  )}

                                  {!logoUrl && (

                                    <div className="w-full h-full bg-blue-500 rounded flex items-center justify-center text-white text-xs font-bold">

                                      {initials}

                                    </div>

                                  )}

                                </div>

                                {/* Company Info */}

                                <div className="flex-1 min-w-0">

                                  <div className="font-medium truncate">{capitalizedItemName}</div>

                                  {itemDomain && (

                                    <div className="text-xs text-gray-500 truncate">{itemDomain}</div>

                                  )}

                                </div>

                              </div>

                            );

                          }



                          // For city/keywords/industry, show simple text

                          return (

                            <div

                              key={index}

                              className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700"

                              onClick={() => handleSuggestionClick(item)}

                            >

                              <div className="font-medium">{capitalizedItemName}</div>

                            </div>

                          );

                        })

                      ) : (

                        <div className="p-2 text-sm text-gray-500">No suggestions found</div>

                      )

                    )}

                  </div>

                )}

                {/* Industry suggestions - inline with smaller height, SEPARATE from keyword */}
                {optionType === "industry" && showIndustrySuggestions && (
                  <div className="mt-1 mb-2 bg-white border border-gray-300 rounded shadow-sm max-h-32 overflow-y-auto">
                    {loadingIndustrySuggestions ? (
                      <div className="p-2 text-sm text-gray-500">Loading...</div>
                    ) : industrySuggestions.length > 0 ? (
                      industrySuggestions.map((item, index) => (
                        <div
                          key={index}
                          className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700"
                          onClick={() => handleSuggestionClick(item)}
                        >
                          <div className="font-medium">{item}</div>
                        </div>
                      ))
                    ) : (
                      <div className="p-2 text-sm text-gray-500">No suggestions found</div>
                    )}
                  </div>
                )}

                {/* Gap separator */}
                {optionType === "industry" && <div className="my-3 border-t border-gray-200" />}

                {/* Keyword search for Industry filter - placed AFTER industry suggestions */}
                {optionType === "industry" && (
                  <div className="mb-3 search-bar relative">
                    <div className="relative">
                      <input
                        value={industryKeywordInput}
                        onChange={(e) => setIndustryKeywordInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (industryKeywordInput.trim()) {
                              onHandleCheckboxChange("keywords", industryKeywordInput.trim());
                              setIndustryKeywordInput("");
                              setShowIndustryKeywordSuggestions(false);
                            }
                          }
                        }}
                        placeholder="Search keywords..."
                        className="w-full p-1 text-sm font-normal border border-gray-300 rounded shadow-sm search-bar-input focus:outline-1 focus:outline-blue-300"
                      />

                      {showIndustryKeywordSuggestions && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setShowIndustryKeywordSuggestions(false)} />
                          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-md shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                            {loadingIndustryKeywordSuggestions ? (
                              <div className="px-3 py-2 text-sm text-gray-500">Loading...</div>
                            ) : industryKeywordSuggestions.length > 0 ? (
                              industryKeywordSuggestions.map((item, index) => (
                                <div
                                  key={index}
                                  className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700"
                                  onClick={() => handleIndustryKeywordSuggestionClick(item)}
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
                )}

              </div>

            )}

            {hasYearFilter && (

              <FoundedYearFilter handleItemSelect={handleItemSelect} />

            )}



            {!hasYearFilter && (

              <ul className="ml-1 overflow-y-scroll font-normal max-h-44">

                {filterItems.map((option, index) => (

                  <li

                    className="flex items-center py-2 pr-1 text-xs border-b cursor-pointer checkbox-container-div hover:bg-blue-50"

                    key={index}

                  >

                    <label className="flex items-center w-full cursor-pointer">

                      <input

                        className={`${optionType}-checkbox mr-2 cursor-pointer`}

                        type="checkbox"

                        value={option}

                        checked={includedOptions[optionType]?.includes(option)}

                        onChange={(e) => handleItemSelect(e.target.value)}

                      />

                      <span className="font-semibold text-gray-700 checkmark">

                        {option}

                      </span>

                    </label>

                  </li>

                ))}

              </ul>

            )}

          </div>

        )}

      </div>

    </div>

  );

};



OptionFilter.propTypes = {

  includedOptions: PropTypes.object.isRequired,

  excludedOptions: PropTypes.object.isRequired,

  visibleSection: PropTypes.string,

  hasSearch: PropTypes.bool.isRequired,

  searchInput: PropTypes.string.isRequired,

  onSearchInputChange: PropTypes.func.isRequired,

  onSearchInputKeyPress: PropTypes.func.isRequired,

  onSearchTrigger: PropTypes.func.isRequired,

  isDataLoading: PropTypes.bool.isRequired,

  onToggleVisibility: PropTypes.func.isRequired,

  onClearAllOptions: PropTypes.func.isRequired,

  onHandleCheckboxChange: PropTypes.func.isRequired,

  onSelectExcludeOptions: PropTypes.func.isRequired,

  optionsList: PropTypes.array.isRequired,

  icon: PropTypes.elementType.isRequired,

  label: PropTypes.string.isRequired,

  optionType: PropTypes.string.isRequired,

  hasYearFilter: PropTypes.bool,

};



export default OptionFilter;

