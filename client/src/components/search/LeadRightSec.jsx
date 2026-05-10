import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import LeadTable from "./LeadTable";
import Pagination from "./Pagination";
import useStore from "../../store/store";
import API_CONFIG from "../../utils/apiConstant";
import { saveItemToDatabase, saveSearchShareState } from "../../api/mutation";
import LeadRightTopbar from "./LeadRightTopbar";
import LeadSelectBar from "./LeadSelectBar";
import { toast } from "react-toastify";
import useCreditDeduction from "../../hooks/useCreditDeduction";
import { useSearchParams } from "react-router-dom";
import { formatContacts } from "../../utils/contactFormatter";
import { saveRecentSearch } from "../../services/searchServices";

const BASE_URL = API_CONFIG.API_ENDPOINT;

/* =====================================================
   ✅ FIXED: fetchData FUNCTION (was causing syntax error)
===================================================== */
const fetchData = async (filters, excludedFilters, viewType) => {
  const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");

  // Use search endpoint for all view types to ensure consistent data structure
  const response = await axios.post(
    `${BASE_URL}/api/search`,
    { filters, excludedFilters, viewType },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
  );

  console.log("[fetchData] Response:", {
    status: response.status,
    hasResults: !!response.data?.results,
    resultsLength: response.data?.results?.length,
    hasCounts: !!response.data?.counts,
    counts: response.data?.counts,
  });

  if (response.status !== 200) {
    throw new Error("Failed to fetch data");
  }

  // Adapter for old API response
  if (response.data.total !== undefined && !response.data.counts) {
    console.warn("Received stale API response. Adapting counts object...");

    response.data.counts = {
      total: response.data.total,
      saved: 0,
      new: response.data.total,
    };
  }

  return response.data;
};

const LeadRightSec = ({
  handleMouseEnter,
  handleMouseLeave,
  setHoveredProfile,
  setDataItem,
}) => {
  const {
    filters,
    excludedFilters,
    setIsDataLoading,
    setInitialFilters,
    setVisibleColumns,
    visibleColumns,
    setSavedCount,
    incrementSavedCount,
  } = useStore();

  const [visibleEmails, setVisibleEmails] = useState({});
  const [visiblePhoneNumber, setVisiblePhoneNumber] = useState({});
  const [loadingItemId, setLoadingItemId] = useState(null);
  const [searchParams] = useSearchParams();
  const isInitialLoad = useRef(true);

  const { deductCredit, isLoading: isCreditDeducting } = useCreditDeduction();

  /* ===============================
     REACT QUERY
  =============================== */
  const queryClient = useQueryClient();

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["data", filters, excludedFilters],
    queryFn: () => fetchData(filters, excludedFilters, filters.viewType),
    keepPreviousData: false, // Disable stale data keeping
    staleTime: 0, // Always fetch fresh data
    cacheTime: 0, // Don't cache - always refetch
    refetchOnMount: 'always', // Always refetch on mount
    refetchOnWindowFocus: false, // Don't refetch when window regains focus
  });

  const recentSearchKeyRef = useRef(null);
  const currentShareIdRef = useRef(null);
  const hasClearedCache = useRef(false);

  const getFiltersKey = (filtersObj, excludedObj) => {
    const stableStringify = (obj) => {
      if (!obj || typeof obj !== "object") return JSON.stringify(obj);

      const sortedKeys = Object.keys(obj).sort();
      const entries = sortedKeys.map((key) => {
        const value = obj[key];
        if (Array.isArray(value)) {
          return [key, [...value].sort()];
        }
        if (value && typeof value === "object") {
          return [key, stableStringify(value)];
        }
        return [key, value];
      });

      return JSON.stringify(Object.fromEntries(entries));
    };

    return `${stableStringify(filtersObj)}|${stableStringify(excludedObj)}`;
  };

  useEffect(() => {
    setIsDataLoading(isLoading);
  }, [isLoading, setIsDataLoading]);

  // Clear ALL stale cache on mount and force refetch - run only once
  useEffect(() => {
    const shareId = searchParams.get("s");
    if (shareId) return; // Skip clearing if restoring from share link
    
    // Clear React Query cache
    queryClient.clear();
    queryClient.invalidateQueries({ queryKey: ["data"] });
    // Clear localStorage search data to prevent stale filters
    localStorage.removeItem("prospectSearchFilters");
    localStorage.removeItem("prospectExcludedFilters");
    hasClearedCache.current = true;
    console.log("[LeadRightSec] All cache and localStorage cleared on mount");
    // Force immediate refetch after a short delay
    const timer = setTimeout(() => {
      refetch();
      console.log("[LeadRightSec] Forced refetch executed");
    }, 100);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty deps = run once on mount

  const LOCAL_STORAGE_FILTERS_KEY = "prospectSearchFilters";
  const LOCAL_STORAGE_EXCLUDED_KEY = "prospectExcludedFilters";
  const LOCAL_STORAGE_COLUMNS_KEY = "prospectVisibleColumns";

  // Persist filters + columns in localStorage (and save recent search)
  useEffect(() => {
    if (!isInitialLoad.current) {
      try {
        localStorage.setItem(LOCAL_STORAGE_FILTERS_KEY, JSON.stringify(filters));
        localStorage.setItem(LOCAL_STORAGE_EXCLUDED_KEY, JSON.stringify(excludedFilters));
        localStorage.setItem(LOCAL_STORAGE_COLUMNS_KEY, JSON.stringify(visibleColumns));
      } catch (error) {
        console.warn("Failed to persist filters to localStorage", error);
      }

      // Count total search filters applied (excluding layout/relevance settings)
      const countSearchFilters = (filtersObject) => {
        return Object.entries(filtersObject).reduce((total, [key, filter]) => {
          // Exclude system fields and layout/relevance settings
          if (
            key === "currentPage" ||
            key === "limit" ||
            key === "viewType" ||
            key === "sortOrder" ||
            key === "selectedRelevances" ||
            key === "appliedRelevances" ||
            key === "appliedSortOrder"
          )
            return total; // Exclude system fields

          if (Array.isArray(filter)) {
            return total + filter.length;
          }
          return total + (filter ? 1 : 0);
        }, 0);
      };

      const totalSearchFiltersApplied =
        countSearchFilters(filters) + countSearchFilters(excludedFilters);

      if (totalSearchFiltersApplied > 0) {
        const currentKey = getFiltersKey(filters, excludedFilters);

        // Prevent saving duplicates from rapid filter changes (e.g., when navigating from dashboard)
        if (currentKey !== recentSearchKeyRef.current) {
          recentSearchKeyRef.current = currentKey;
          saveRecentSearch(filters, excludedFilters).catch((error) => {
            console.error("Failed to save recent search:", error);
          });

          // Update browser URL with short link
          (async () => {
            try {
              const result = await saveSearchShareState(filters, excludedFilters, visibleColumns);
              if (result.url) {
                currentShareIdRef.current = result.shareId;
                window.history.replaceState(null, '', result.url);
              }
            } catch (error) {
              console.warn("Failed to update URL with short link:", error);
            }
          })();
        } else {
          // No filters applied, clear URL
          window.history.replaceState(null, '', '/search');
        }
      } else {
        // No filters applied, clear URL
        window.history.replaceState(null, '', '/search');
      }
    } else {
      isInitialLoad.current = false;
    }
  }, [filters, excludedFilters, visibleColumns]);

  /* ===============================
     SHARE LINK RESTORE
  =============================== */
  useEffect(() => {
    const shareId = searchParams.get("s");

    if (!shareId) return;

    axios
      .get(`${BASE_URL}/api/search/share-state/${shareId}`)
      .then((res) => {
        //console.log("Shared state received:", res.data);
        if (res.data.filters || res.data.excludedFilters) {
          setInitialFilters(
            res.data.filters || {},
            res.data.excludedFilters || {},
          );
        }
        // Restore layout (visibleColumns)
        if (res.data.visibleColumns) {
         // console.log("Restoring layout:", res.data.visibleColumns);
          setVisibleColumns(res.data.visibleColumns);
        }
      })
      .catch((error) => {
        console.error("Failed to fetch shared state:", error);
      });
  }, [searchParams, setInitialFilters, setVisibleColumns]);

  /* ===============================
     RESTORE FILTERS ON PAGE RELOAD
  =============================== */
  useEffect(() => {
    const shareId = searchParams.get("s");
    if (shareId) return; // share link already handles state restore
    
    // Skip if we just cleared cache (fresh load)
    if (hasClearedCache.current) {
      console.log("[LeadRightSec] Skipping filter restore - cache was cleared");
      return;
    }

    const savedFilters = localStorage.getItem("prospectSearchFilters");
    const savedExcluded = localStorage.getItem("prospectExcludedFilters");
    const savedColumns = localStorage.getItem("prospectVisibleColumns");

    if (!savedFilters && !savedExcluded && !savedColumns) return;

    try {
      const parsedFilters = savedFilters ? JSON.parse(savedFilters) : {};
      const parsedExcluded = savedExcluded ? JSON.parse(savedExcluded) : {};
      const parsedColumns = savedColumns ? JSON.parse(savedColumns) : null;

      if (Object.keys(parsedFilters).length || Object.keys(parsedExcluded).length) {
        setInitialFilters(parsedFilters, parsedExcluded);
      }
      if (parsedColumns) {
        setVisibleColumns(parsedColumns);
      }
    } catch (error) {
      console.warn("Failed to restore persisted filters:", error);
    }
  }, [searchParams, setInitialFilters, setVisibleColumns]);

  /* ===============================
     FORMAT CONTACTS
  =============================== */
  // Debug: Log data structure
  if (data) {
    console.log("[LeadRightSec] data structure:", {
      hasResults: !!data.results,
      resultsLength: data.results?.length,
      hasCounts: !!data.counts,
      counts: data.counts,
      firstResult: data.results?.[0] ? { _id: data.results[0]._id, keys: Object.keys(data.results[0]).slice(0, 5) } : null
    });
  }
  
  // Debug: Log error
  if (error) {
    console.error("[LeadRightSec] Query error:", error);
  }
  
  // Debug: Track data changes
  useEffect(() => {
    console.log("[LeadRightSec] DATA CHANGED:", {
      isLoading,
      resultsLength: data?.results?.length,
      counts: data?.counts,
    });
  }, [data, isLoading]);

  
  const formattedContacts = data?.results ? formatContacts(data.results) : [];

  // Debug: Check for invalid items in search results
  if (data?.results) {
    const invalidItems = data.results.filter(item => {
      const src = item._source || item;
      return !(src.person_name || src.organization_name || src.person_email);
    });
    if (invalidItems.length > 0) {
      console.warn("[LeadRightSec] Found invalid items in search results:", invalidItems.length);
      console.log("[LeadRightSec] Invalid items sample:", invalidItems.slice(0, 2));
    }
  }

// Apply sorting based on appliedRelevances
  const { appliedRelevances, appliedSortOrder } = useStore();
  const sortedContacts = [...formattedContacts].sort((a, b) => {
    // Field name mapping from display names to data keys
    const fieldMap = {
      "Relevance": "relevance",
      "Company": "company",
      "Name": "name",
      "Country": "country",
      "Email": "email",
      "Phone": "phone",
      "Location": "location",
      "Employees": "employees",
      "Industry": "industry",
      "Keywords": "keywords",
    };

    // Sort by each selected field in order
    for (let i = 0; i < appliedRelevances.length; i++) {
      const sortBy = appliedRelevances[i];
      const field = fieldMap[sortBy] || sortBy.toLowerCase();
      const valueA = a[field];
      const valueB = b[field];

      if (valueA === undefined || valueB === undefined) {
        continue;
      }

      let comparison = 0;

      // String comparison
      if (typeof valueA === "string" && typeof valueB === "string") {
        comparison = valueA.localeCompare(valueB);
      }
      // Number comparison
      else if (typeof valueA === "number" && typeof valueB === "number") {
        comparison = valueA - valueB;
      }
      // Mixed types - convert to string
      else {
        const aStr = String(valueA);
        const bStr = String(valueB);
        comparison = aStr.localeCompare(bStr);
      }

      // If values are different, apply sort order and return
      if (comparison !== 0) {
        return appliedSortOrder === "ascending" ? comparison : -comparison;
      }
    }

    return 0;
  });

  const saveMutation = useMutation({
    mutationFn: saveItemToDatabase,
    onSuccess: () => {
      // Refetch search results so saved flags and counts can update
      queryClient.invalidateQueries({ queryKey: ["data"] });
      queryClient.invalidateQueries({ queryKey: ["savedContacts"] });
      localStorage.removeItem("savedContactsCache");
    },
  });

  /* ===============================
     ACTION HANDLERS
  =============================== */

  const handleEmailClick = async (id) => {
    setLoadingItemId(id);

    // Avoid double-counting saved items
    const existingItem = data?.results?.find((item) => item._id === id);
    const wasAlreadySaved = existingItem?.is_saved;
    const hasEmail = existingItem?._source?.person_email || existingItem?.person_email;

    try {
      await saveMutation.mutateAsync({ savedItems: id });
      if (!wasAlreadySaved) {
        incrementSavedCount(1);
      }

      // Only deduct email credit if not already revealed
      const { isCreditRevealed, markCreditRevealed } = useStore.getState();
      if (!isCreditRevealed(id, "email") && hasEmail) {
        await deductCredit({ type: "email", quantity: 1 });
        markCreditRevealed(id, "email");
      }

      setVisibleEmails((prev) => ({
        ...prev,
        [id]: true,
      }));
    } catch (error) {
      toast.error(error?.response?.data?.message);
    } finally {
      setLoadingItemId(null);
    }
  };

  const handlePhoneClick = async (id) => {
    setLoadingItemId(id);

    // Avoid double-counting saved items
    const existingItem = data?.results?.find((item) => item._id === id);
    const wasAlreadySaved = existingItem?.is_saved;
    const hasPhone = existingItem?._source?.person_phone || existingItem?.person_phone;

    try {
      await saveMutation.mutateAsync({ savedItems: id });
      if (!wasAlreadySaved) {
        incrementSavedCount(1);
      }

      // Only deduct phone credit if not already revealed
      const { isCreditRevealed, markCreditRevealed } = useStore.getState();
      if (!isCreditRevealed(id, "phone") && hasPhone) {
        await deductCredit({ type: "phone", quantity: 1 });
        markCreditRevealed(id, "phone");
      }

      setVisiblePhoneNumber((prev) => ({
        ...prev,
        [id]: true,
      }));
    } catch (error) {
      toast.error(error?.response?.data?.message);
    } finally {
      setLoadingItemId(null);
    }
  };

  /* ===============================
     UI
  =============================== */

  return (
    <div className="w-[94vw] mx-3 md:mx-4 mt-3 overflow-y-hidden right-company-section flex flex-col h-full">
      <LeadRightTopbar data={data} isLoading={isLoading} />
      <LeadSelectBar data={data} />

      <div className="lead-table-div flex-1 overflow-x-auto overflow-y-auto border border-gray-300 rounded-lg relative bg-white shadow-sm min-h-0">
        <LeadTable
          handleMouseEnter={handleMouseEnter}
          handleMouseLeave={handleMouseLeave}
          data={sortedContacts}
          error={error}
          isLoading={isLoading}
          isEmailVisible={visibleEmails}
          onEmailClick={handleEmailClick}
          isPhoneVisible={visiblePhoneNumber}
          onPhoneClick={handlePhoneClick}
          viewType={filters.viewType}
          loadingItemId={loadingItemId || isCreditDeducting}
          setDataItem={setDataItem}
          showEmailStatus={filters.emailStatus?.length > 0}
        />
      </div>

      <Pagination data={data?.counts} />
    </div>
  );
};

export default LeadRightSec;
