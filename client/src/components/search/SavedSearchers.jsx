// src/components/search/SavedSearches.jsx
import { Bookmark, EllipsisVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "react-toastify";
import { deleteSavedSearch } from "../../services/searchServices";
import useStore from "../../store/store";

const VALID_FILTER_KEYS = [
  "countries", "city", "zip", "jobTitle", "list", "industry", "seniority",
  "personName", "employeeRange", "revenueRange", "emailStatus", "emailType",
  "foundedYear", "organizationName", "gender", "stage"
];

const FILTER_LABELS = {
  countries: "Country",
  city: "City",
  zip: "ZIP / Postal Code",
  jobTitle: "Job Title",
  list: "List",
  industry: "Industry",
  seniority: "Seniority",
  personName: "Name",
  employeeRange: "Employees",
  revenueRange: "Annual Revenue",
  emailStatus: "Email Status",
  emailType: "Email Type",
  foundedYear: "Founded Year",
  organizationName: "Company Name",
  gender: "Gender",
  stage: "Stage",
};

import { useNavigate } from "react-router-dom";

const SavedSearches = ({ searches = [], onDelete }) => {
  const [openMenuId, setOpenMenuId] = useState(null);
  const setLastSavedUpdate = useStore((state) => state.setLastSavedUpdate);
  const navigate = useNavigate();

  const applySearch = (search) => {
    const filtersObj = search?.searchParams?.filters || search?.filters || {};
    const excludedObj = search?.searchParams?.excludedFilters || {};
    useStore.getState().setInitialFilters(filtersObj, excludedObj);
    navigate("/");
  };

  const handleBookmarkClick = async (e, id) => {
    e.stopPropagation();
    const ok = await deleteSavedSearch(id);
    if (ok) {
      toast.success("Removed from saved searches");
      setLastSavedUpdate(Date.now());
      if (onDelete) {
        setTimeout(() => onDelete(id), 50);
      }
    } else {
      toast.error("Failed to remove saved search");
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    const ok = await deleteSavedSearch(id);
    if (ok) {
      setOpenMenuId(null);
      toast.success("Deleted saved search");
      setLastSavedUpdate(Date.now());
      if (onDelete) {
        setTimeout(() => onDelete(id), 50);
      }
    } else {
      toast.error("Failed to delete saved search");
    }
  };

  const getFilterDisplayText = (search) => {
    const filters = search?.searchParams?.filters || search?.filters || {};

    const isEmptyValue = (value) => {
      if (value == null || value === "") return true;
      if (Array.isArray(value)) return value.length === 0;
      if (typeof value === "object") return Object.keys(value).length === 0;
      return false;
    };

    const filledFilters = Object.entries(filters)
      .filter(([key, value]) => {
        return VALID_FILTER_KEYS.includes(key) && !isEmptyValue(value);
      })
      .slice(0, 3);

    if (filledFilters.length === 0) {
      return search?.searchName || search?.title || "Unnamed Search";
    }

    return filledFilters
      .map(([key, value]) => {
        const label = FILTER_LABELS[key] || key;
        if (Array.isArray(value)) {
          return `${label}: ${value.join(", ")}`;
        }
        return `${label}: ${value}`;
      })
      .join(", ");
  };

  const getFormattedDate = (dateString) => {
    try {
      return dateString
        ? new Date(dateString).toLocaleDateString()
        : new Date().toLocaleDateString();
    } catch {
      return new Date().toLocaleDateString();
    }
  };

  return (
    <ul className="space-y-2 flex-1">
      {searches.length === 0 ? (
        <div className="flex items-center justify-center h-[150px] text-gray-400">
          No saved searches found
        </div>
      ) : (
        searches.map((search, index) => {
          const itemId = search._id || index;
          const displayText = getFilterDisplayText(search);

          return (
            <li
              key={itemId}
              className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50"
            >
              {/* Left Content */}
              <div className="flex flex-col">
                <span className="text-sm font-medium">{displayText}</span>
                <span className="text-xs text-gray-400">
                  {getFormattedDate(search.createdAt)}
                </span>
              </div>

              {/* Right Actions */}
              <div className="flex items-center gap-3">
                <Bookmark
                  size={18}
                  className="text-blue-500 fill-blue-500 hover:text-blue-600 transition-colors cursor-pointer"
                  onClick={(e) => handleBookmarkClick(e, itemId)}
                />

                {/* 3 Dots Menu */}
                <div className="relative">
                  <EllipsisVertical
                    size={18}
                    className="cursor-pointer hover:text-blue-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(openMenuId === itemId ? null : itemId);
                    }}
                  />

                  {openMenuId === itemId && (
                    <div className="absolute right-0 mt-2 w-32 bg-white border border-gray-200 rounded shadow-lg z-50">
                      <button
                        onClick={(e) => handleDelete(e, itemId)}
                        className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 gap-2"
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })
      )}
    </ul>
  );
};

export default SavedSearches;
