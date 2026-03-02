import { useState, useEffect, useRef } from "react";
import useStore from "../store/store";
import { saveRecentSearch } from "../services/searchServices";

const useFilterLogic = () => {
  const {
    filters,
    setFilters,
    excludedFilters,
    setExcludeFilters,
    clearSpecificFilter,
    resetFilters,
    setTotalFiltersApplied,
    isDataLoading,
    setLastRecentUpdate,
  } = useStore();
  const [visibleSection, setVisibleSection] = useState(null);
  const [searchInputs, setSearchInputs] = useState({});
  const filterRef = useRef(null);

  const handleItemSelect = (key, item) => setFilters(key, item);
  const handleExcludeItemSelect = (key, item) => setExcludeFilters(key, item);
  const clearFilter = (key) => clearSpecificFilter(key);
  const toggleVisibility = (section) =>
    setVisibleSection((prev) => (prev === section ? null : section));

  const handleSearchTrigger = (filterType) => {
    if (searchInputs[filterType]?.trim()) {
      setFilters(filterType, searchInputs[filterType].trim());
      setSearchInputs((prev) => ({ ...prev, [filterType]: "" }));
    }
  };

  const handleSearchInputChange = (event, filterType) => {
    setSearchInputs((prev) => ({ ...prev, [filterType]: event.target.value }));
  };

  const handleSearchInputKeyPress = (event, filterType) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSearchTrigger(filterType);
    }
  };

  const handleClickOutside = (event) => {
    if (filterRef.current && !filterRef.current.contains(event.target)) {
      setVisibleSection(null);
    }
  };

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Count total filters applied, excluding specific keys like 'currentPage'
  const countSelectedFilters = (filtersObject) => {
    return Object.entries(filtersObject).reduce((total, [key, filter]) => {
      if (key === "currentPage" || key === "limit" || key === "viewType")
        return total; // Exclude system fields

      if (Array.isArray(filter)) {
        return total + filter.length;
      }
      return total + (filter ? 1 : 0);
    }, 0);
  };

  const totalFiltersApplied =
    countSelectedFilters(filters) + countSelectedFilters(excludedFilters);

  // Update the parent component's state
  useEffect(() => {
    setTotalFiltersApplied(totalFiltersApplied);

    // whenever filters change (and there is at least one real filter), record a recent search
    if (totalFiltersApplied > 0) {
      // pass plain objects; backend will trim to needed fields
      saveRecentSearch(filters, excludedFilters).then(() => {
        // signal dashboard to refresh
        setLastRecentUpdate(Date.now());
      });
    }
  }, [totalFiltersApplied, setTotalFiltersApplied, filters, excludedFilters, setLastRecentUpdate]);

  return {
    filters,
    excludedFilters,
    visibleSection,
    searchInputs,
    handleItemSelect,
    handleExcludeItemSelect,
    clearFilter,
    toggleVisibility,
    handleSearchInputChange,
    handleSearchInputKeyPress,
    handleSearchTrigger,
    filterRef,
    totalFiltersApplied,
    resetFilters,
    isDataLoading,
  };
};

export default useFilterLogic;
