import { create } from "zustand";

// Define initial filter state separately for reusability and clarity
const initialFilters = {
  currentPage: 1,
  limit: 25,
  viewType: "new",
  countries: [],
  city: [],
  zip: [],
  jobTitle: [],
  seniority: [],
  industry: [],
  gender: [],
  emailStatus: [],
  employeeRange: [],
  personName: [], // already আছে (keep it)
  revenueRange: [],
  stage: [],
  emailType: [],
  list: [],
  organizationName: [], // Added Company Name
};

const initialExcludedFilters = {
  countries: [],
  city: [],
  zip: [],
  jobTitle: [],
  seniority: [],
  industry: [],
  gender: [],
  emailStatus: [],
  employeeRange: [],
  personName: [], // already আছে (keep it)
  revenueRange: [],
  stage: [],
  emailType: [],
  list: [],
  organizationName: [], // Added Company Name
};

const useStore = create((set) => ({
  // auth state
  isLoggedIn: false,
  setIsLoggedIn: (status) => set({ isLoggedIn: status }),

  user: null,
  setUser: (userData) => set({ user: userData }),

  isAdminLoggedIn: true,
  setAdminIsLoggedIn: (status) => set({ isAdminLoggedIn: status }),

  admin: null,
  setAdmin: (adminData) => set({ admin: adminData }),

  //Search Page state

  isSaveLeadsVisible: false,
  setSaveLeadsVisible: (value) =>
    set({
      isSaveLeadsVisible: value,
    }),

  isExportLeadsVisible: false,
  setExportLeadsVisible: (value) =>
    set({
      isExportLeadsVisible: value,
    }),

  isLeadProfileVisible: false,
  setLeadProfileVisible: (value) =>
    set({
      isLeadProfileVisible: value,
    }),

  isDataLoading: false,
  setIsDataLoading: (value) =>
    set({
      isDataLoading: value,
    }),

  totalFiltersApplied: 0,
  setTotalFiltersApplied: (value) =>
    set({
      totalFiltersApplied: value,
    }),

  // filter state

  filters: initialFilters,

  excludedFilters: initialExcludedFilters,

  setFilters: (key, item) =>
    set((state) => {
      // Handle specific case for foundedYear
      if (key === "foundedYear") {
        const { minYear, maxYear } = item;

        return {
          filters: {
            ...state.filters,
            foundedYear: {
              minYear: item.minYear !== undefined ? item.minYear : minYear,
              maxYear: item.maxYear !== undefined ? item.maxYear : maxYear,
            },
            currentPage: 1,
          },
        };
      }

      // Handle array-based filter updates
      if (Array.isArray(state.filters[key])) {
        const currentArray = state.filters[key];
        const itemExists = currentArray.includes(item);
        return {
          filters: {
            ...state.filters,
            [key]: itemExists
              ? currentArray.filter((i) => i !== item)
              : [...currentArray, item],
            currentPage: 1,
          },
        };
      }

      // Handle non-array filters (e.g., currentPage)
      return {
        filters: {
          ...state.filters,
          [key]: item,
        },
      };
    }),

  setExcludeFilters: (key, item) =>
    set((state) => {
      // Handle array-based filter updates
      if (Array.isArray(state.excludedFilters[key])) {
        const currentArray = state.excludedFilters[key];
        const itemExists = currentArray.includes(item);
        return {
          excludedFilters: {
            ...state.excludedFilters,
            [key]: itemExists
              ? currentArray.filter((i) => i !== item)
              : [...currentArray, item],
            currentPage: 1,
          },
        };
      }

      // Handle non-array filters (e.g., currentPage)
      return {
        excludeFilters: {
          ...state.excludedFilters,
          [key]: item,
        },
      };
    }),

  // Clear a specific filter by key
  clearSpecificFilter: (key) =>
    set((state) => ({
      filters: {
        ...state.filters,
        [key]: Array.isArray(state.filters[key]) ? [] : "", // Reset array to empty or set to empty string for non-arrays
        currentPage: 1, // Reset currentPage to 1 if required
      },
    })),

  clearSpecificExcludeFilter: (key) =>
    set((state) => ({
      excludedFilters: {
        ...state.excludedFilters,
        [key]: Array.isArray(state.excludedFilters[key]) ? [] : "", // Reset array to empty or set to empty string for non-arrays
        currentPage: 1, // Reset currentPage to 1 if required
      },
    })),

  // Reset all filters function
  resetFilters: () =>
    set({
      filters: initialFilters,
      excludeFilters: initialExcludedFilters,
    }),

  // LeadRightSec state

  checkedItems: [],
  toggleCheckedItems: (item) =>
    set((state) => {
      const isChecked = state.checkedItems.some(
        (checkedItem) => checkedItem._id === item._id,
      );
      return {
        checkedItems: isChecked
          ? state.checkedItems.filter(
            (checkedItem) => checkedItem._id !== item._id,
          ) // Uncheck
          : [...state.checkedItems, item], // Check
      };
    }),

  toggleAllCheckedItems: (allItems) => set({ checkedItems: allItems }),

  clearCheckedItems: () =>
    set({
      checkedItems: [],
    }),

  // contact states
  isContactEditColumnsVisible: false,
  setContactEditColumnsVisible: (value) =>
    set({
      isContactEditColumnsVisible: value,
    }),

  isCreateNewPropertyVisible: false,
  setCreateNewPropertyVisible: (value) =>
    set({
      isCreateNewPropertyVisible: value,
    }),

  isExportVisible: false,
  setExportVisible: (value) =>
    set({
      isExportVisible: value,
    }),

  isCreateNewContactVisible: false,
  setCreateNewContactVisible: (value) =>
    set({ isCreateNewContactVisible: value }),

  // Plans and Pricing States
  selectedPlan: null,
  setSelectedPlan: (value) => set({ selectedPlans: value }),
}));

export default useStore;
