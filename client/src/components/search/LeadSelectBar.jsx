import SelectOptions from "./SelectOptions";
import { useState, useRef, useEffect } from "react";
import useStore from "../../store/store.js";

import { FolderUp, ChevronDown, Save } from "lucide-react";
import { toast } from "react-toastify";

function LeadSelectBar({ data }) {
  const {
    checkedItems,
    toggleAllCheckedItems,
    clearCheckedItems,
    setSaveLeadsVisible,
    setExportLeadsVisible,
    filters,
    setFilters,
    selectedEmployeeCount,
    setSelectedEmployeeCount,
  } = useStore();

  const viewType = filters.viewType;

  const [isSelectVisible, setIsSelectVisible] = useState(false);
  const [isAdvanceVisible, setIsAdvanceVisible] = useState(true);

  const toggleRef = useRef(null);
  const dropdownRef = useRef(null);

  const handleSelectClick = (event) => {
    // event.stopPropagation();
    setIsSelectVisible((prev) => !prev);
  };

  const handleAdvanceClick = () => {
    setIsAdvanceVisible(!isAdvanceVisible);
  };

  const [numberPeopleValue, setPeopleNumberValue] = useState(0);
  const [numberPagesValue, setPagesNumberValue] = useState(0);

  const handlePeopleChange = (e) => {
    setPeopleNumberValue(e.target.value);
  };

  const handlePagesChange = (e) => {
    setPagesNumberValue(e.target.value);
  };

  const handleApplySelection = () => {
    const peopleCount = Number(numberPeopleValue);
    const pagesCount = Number(numberPagesValue);

    console.log("[handleApplySelection] peopleCount:", peopleCount, "pagesCount:", pagesCount);
    console.log("[handleApplySelection] data:", data);

    if (!data?.results?.length) return;

    const pageSize = Number(filters.limit) || data.results.length;

    let selectCount = 0;
    if (peopleCount > 0) {
      selectCount = peopleCount;
    } else if (pagesCount > 0) {
      selectCount = pagesCount * pageSize;
    } else {
      toast.info("Enter a number of people or pages to select");
      return;
    }

    console.log("[handleApplySelection] selectCount:", selectCount);

    // Filter only valid items with _id
    const validResults = data.results.filter((item) =>
      item && item._id && typeof item._id === "string" && item._id.length > 0
    );

    console.log("[handleApplySelection] validResults count:", validResults.length);

    // Group results by company (organization_name)
    const groupedByCompany = validResults.reduce((acc, item) => {
      const companyName = item._source?.organization_name || "Unknown Company";
      if (!acc[companyName]) {
        acc[companyName] = [];
      }
      acc[companyName].push(item);
      return acc;
    }, {});

    console.log("[handleApplySelection] groupedByCompany:", Object.keys(groupedByCompany).map(key => ({ company: key, count: groupedByCompany[key].length })));

    // Select up to selectCount employees per company
    const itemsToSelect = [];
    const companiesWithLessData = [];
    Object.values(groupedByCompany).forEach((companyItems) => {
      const itemsToTake = companyItems.slice(0, selectCount);
      itemsToSelect.push(...itemsToTake);
      if (companyItems.length < selectCount) {
        companiesWithLessData.push(companyItems[0]._source?.organization_name || "Unknown Company");
      }
    });

    console.log("[handleApplySelection] itemsToSelect count:", itemsToSelect.length);

    if (itemsToSelect.length === 0) {
      toast.info("No items available to select");
      return;
    }

    toggleAllCheckedItems(itemsToSelect);
    const companyCount = Object.keys(groupedByCompany).length;

    // Set selected employee count for display in table
    setSelectedEmployeeCount(selectCount);

    // Show warning if some companies have fewer employees than selected
    if (companiesWithLessData.length > 0) {
      toast.warning(
        `Selected ${itemsToSelect.length} employees from ${companyCount} companies. ` +
        `${companiesWithLessData.length} company/companies have less than ${selectCount} employees on this page.`
      );
    } else {
      toast.success(`Selected ${itemsToSelect.length} employees from ${companyCount} companies (${selectCount} per company).`);
    }

    setIsSelectVisible(false);
  };

  const handleSelectAllCheckBox = () => {
    // Only select items with valid _id
    const allItems = data?.results?.filter((item) =>
      item && item._id && typeof item._id === "string" && item._id.length > 0
    ) || [];
    toggleAllCheckedItems(allItems);
    setIsSelectVisible(false);
  };

  const handleSelectAllPeople = () => {
    const allItems = data?.results?.filter((item) =>
      item && item._id && typeof item._id === "string" && item._id.length > 0
    ) || [];
    toggleAllCheckedItems(allItems);
    setIsSelectVisible(false);
  };

  const handleClearAllCheckBox = () => {
    clearCheckedItems();
    setSelectedEmployeeCount(null);
    setIsSelectVisible(false);
  };

  const handleClickOutside = (event) => {
    if (
      dropdownRef.current &&
      !dropdownRef.current.contains(event.target) &&
      !toggleRef.current.contains(event.target)
    ) {
      setIsSelectVisible(false);
    }
  };

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    clearCheckedItems();
    setIsSelectVisible(false); // Optionally hide the dropdown
  }, [viewType, clearCheckedItems]);

  // handle export of selected items
  const handleExport = () => {
    if (checkedItems.length === 0) {
      alert("Please select at least one item to export");
      return;
    }

    // Prepare data for export
    const selectedItemsData = data.results.filter((item) =>
      checkedItems.includes(item._id)
    );

    // Define CSV header
    const header =
      "ID,Name,Title,Email,Phone Number,Company,Company Website URL,Company Linkedin URL,Company Facebook URL,Company Twitter URL,Company Address";

    // Function to escape CSV fields
    const escapeCsvField = (field) => {
      if (field === null || field === undefined) return "";
      // Escape double quotes by replacing them with two double quotes
      // Enclose field in double quotes if it contains commas, double quotes, or new lines
      const escapedField = field.toString().replace(/"/g, '""');
      return /[",\n]/.test(escapedField) ? `"${escapedField}"` : escapedField;
    };

    // Convert data to CSV format
    const csvContent =
      "data:text/csv;charset=utf-8," +
      header +
      "\n" + // Add header to CSV content
      selectedItemsData
        .map((item) => {
          const src = item._source || {};
          const companyAddress = [src.organization_hq_location_city, src.organization_hq_location_state, src.organization_hq_location_country].filter(Boolean).join(", ");
          return [
            escapeCsvField(item._id),
            escapeCsvField(src.person_name),
            escapeCsvField(src.person_title),
            escapeCsvField(src.person_email),
            escapeCsvField(src.person_phone),
            escapeCsvField(src.organization_name),
            escapeCsvField(src.organization_website_url),
            escapeCsvField(src.organization_linkedin_url),
            escapeCsvField(src.organization_facebook_url),
            escapeCsvField(src.organization_twitter_url),
            escapeCsvField(companyAddress),
          ].join(",");
        })
        .join("\n");

    // Create download link
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "leads.csv");
    document.body.appendChild(link);
    link.click();
  };

  return (
    <div className="flex items-center py-2 bg-white border-t lead-head border-x">
      <div
        onClick={(e) => handleSelectClick(e)}
        ref={toggleRef}
        className="toggle-button relative flex cursor-pointer items-center h-[25px] justify-center bg-gray-100 ml-1 mr-4 rounded-sm"
      >
        <input
          type="checkbox"
          className="lead-checkbox-all ml-[4px]"
          checked={
            checkedItems.length === data?.results?.length &&
            checkedItems.length > 0
          }
          onChange={() => {
            if (
              checkedItems.length === data?.results?.length &&
              checkedItems.length > 0
            ) {
              clearCheckedItems();
              setIsSelectVisible(false);
            } else {
              return;
            }
          }}
        />
        {checkedItems.length > 0 && (
          <div className="ml-2">
            <p className="text-sm">{checkedItems.length} Selected</p>
          </div>
        )}
        <ChevronDown
          size={18}
          className="ml-[2px] mr-[1px] text-gray-600 hover:text-blue-500"
        />

        {/* Dropdown anchored to button */}
        {isSelectVisible && data?.results?.length > 0 && (
          <div className="absolute z-30 top-full left-0 mt-1">
            <SelectOptions
              dropdownRef={dropdownRef}
              isAdvanceVisible={isAdvanceVisible}
              handleAdvanceClick={handleAdvanceClick}
              numberPeopleValue={numberPeopleValue}
              handlePeopleChange={handlePeopleChange}
              onSelectAllCheckBox={handleSelectAllCheckBox}
              onApplySelection={handleApplySelection}
              onClearCheckedItems={handleClearAllCheckBox}
              totalCount={data?.counts?.[viewType] || 0}
              onSelectAllPeople={handleSelectAllPeople}
            />
          </div>
        )}
      </div>

      {data?.results?.length > 0 && filters.viewType !== "saved" && (
        <button
          className="flex items-center ml-5 text-sm text-gray-500 transition-colors delay-75 cursor-pointer hover:text-blue-500"
          onClick={() => {
            if (checkedItems.length === 0) {
              toast.warn("Please select at least one item to save.");
            } else {
              setSaveLeadsVisible(true);
            }
          }}
        >
          <span>
            <Save size={17} className="mr-2" />
          </span>
          <span>
            Save leads{checkedItems.length > 0 ? ` (${checkedItems.length})` : ""}
          </span>
        </button>
      )}
      {data?.results?.length > 0 && (
        <button
          className="flex items-center ml-5 text-sm text-gray-500 transition-colors delay-75 cursor-pointer hover:text-blue-500"
          onClick={() => {
            if (checkedItems.length === 0) {
              toast.warn("Please select at least one item to export.");
            } else {
              setExportLeadsVisible(true);
            }
          }}
        >
          <span>
            <FolderUp size={17} className="mr-2" />
          </span>
          <span>
            Export leads{checkedItems.length > 0 ? ` (${checkedItems.length})` : ""}
          </span>
        </button>
      )}
    </div>
  );
}

export default LeadSelectBar;
