import { ChevronDown, Lock, Search, X } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function SelectOptions({
  dropdownRef,
  isAdvanceVisible,
  handleAdvanceClick,
  numberPeopleValue,
  handlePeopleChange,
  numberPagesValue,
  handlePagesChange,
  onSelectAllCheckBox,
  onApplySelection,
  onClearCheckedItems,
  companyValue,
  handleCompanyChange,
  selectedCompany,
  setSelectedCompany,
}) {
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const suggestionRef = useRef(null);

  // Fetch company domain suggestions with debounce
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (companyValue.length >= 2) {
        setLoadingSuggestions(true);
        try {
          const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
          const res = await axios.get(`${BASE_URL}/api/search/company-domain-suggestions?query=${companyValue}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setCompanySuggestions(res.data.suggestions || []);
          setShowCompanyDropdown(true);
        } catch (error) {
          console.error("Failed to fetch company suggestions:", error);
          setCompanySuggestions([]);
        } finally {
          setLoadingSuggestions(false);
        }
      } else {
        setCompanySuggestions([]);
        setShowCompanyDropdown(false);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [companyValue]);

  const handleSuggestionClick = (company) => {
    const companyName = typeof company === 'string' ? company : company.name;
    const employeeCount = typeof company === 'object' ? company.employeeCount : null;
    setSelectedCompany({ name: companyName, employeeCount });
    handleCompanyChange({ target: { value: companyName } });
    setShowCompanyDropdown(false);
    setCompanySuggestions([]);
  };

  const handleCompanyFocus = () => {
    if (companyValue.length >= 2) {
      setShowCompanyDropdown(true);
    }
  };

  const handleCompanyBlur = () => {
    setTimeout(() => setShowCompanyDropdown(false), 200);
  };

  return (
    <div
      ref={dropdownRef}
      onClick={(e) => e.stopPropagation()}
      className="absolute z-30 text-sm font-semibold text-gray-800 bg-white border shadow-md select-options w-72 text-md"
    >
      <div
        className="px-4 py-2 transition-colors delay-75 border-b rounded-t-sm cursor-pointer hover:bg-blue-500 hover:text-white"
        onClick={onSelectAllCheckBox}
      >
        Select this page
      </div>
      <div className="flex items-center justify-between px-4 py-2 transition-colors delay-75 border-b cursor-pointer hover:bg-blue-500 hover:text-white">
        <span>
          <span>Select all people </span>
          <span>(25)</span>
        </span>
        <Lock size={15} />
      </div>
      <div
        onClick={handleAdvanceClick}
        className="flex items-center justify-between px-4 pt-2 pb-3 text-blue-500 cursor-pointer"
      >
        <span>Advance options</span>
        <ChevronDown size={18} />
      </div>
      {isAdvanceVisible && (
        <div className="px-4 py-2 ">
          <div className="relative my-2">
            <div className="flex items-center justify-between mb-1">
              <span>Select Company</span>
              {companyValue && (
                <button
                  onClick={() => handleCompanyChange({ target: { value: '' } })}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="relative search-bar">
              <input
                type="text"
                value={companyValue}
                onChange={handleCompanyChange}
                onFocus={handleCompanyFocus}
                onBlur={handleCompanyBlur}
                placeholder="Search company..."
                className="w-full p-1 text-sm font-normal border border-gray-300 rounded shadow-sm search-bar-input focus:outline-1 focus:outline-blue-300"
              />
              {showCompanyDropdown && (
                <div
                  ref={suggestionRef}
                  className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded shadow-lg max-h-60 overflow-y-auto"
                >
                  {loadingSuggestions ? (
                    <div className="p-2 text-sm text-gray-500">Loading...</div>
                  ) : companySuggestions.length > 0 ? (
                    companySuggestions.map((company, index) => {
                      const companyName = typeof company === 'string' ? company : company.name;
                      const employeeCount = typeof company === 'object' ? company.employeeCount : null;
                      return (
                        <div
                          key={index}
                          className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 text-gray-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSuggestionClick(company);
                          }}
                        >
                          <div className="flex justify-between items-center">
                            <span>{companyName}</span>
                            {employeeCount !== null && (
                              <span className="text-xs text-gray-500">
                                {employeeCount} employees
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-2 text-sm text-gray-500">No suggestions found</div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between my-1">
            <span>Select number of people</span>
            <input
              type="number"
              value={numberPeopleValue}
              onChange={handlePeopleChange}
              className="px-2 py-1 border border-gray-300 rounded-sm w-20 focus:outline-none focus:border-blue-500"
              min="0"
              step="1"
            />
          </div>
          {selectedCompany && numberPeopleValue > selectedCompany.employeeCount && (
            <div className="text-xs text-red-500 mt-1">
              Company has only {selectedCompany.employeeCount} employees
            </div>
          )}
          <button
            type="button"
            className="w-full px-2 py-1 mt-1 mb-2 text-white bg-blue-500 rounded-sm"
            onClick={onApplySelection}
          >
            Apply selection
          </button>
        </div>
      )}
      <div
        className="px-4 py-2 transition-colors delay-75 border-t-2 rounded-b-sm cursor-pointer hover:bg-blue-500 hover:text-white"
        onClick={onClearCheckedItems}
      >
        Clear selection
      </div>
    </div>
  );
}
