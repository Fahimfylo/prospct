import { useEffect, useState } from "react";
import axios from "axios";
import { useQuery, useMutation } from "@tanstack/react-query";
import Cookies from "js-cookie";
import LeadTable from "./LeadTable";
import Pagination from "./Pagination";
import useStore from "../../store/store";
import API_CONFIG from "../../utils/apiConstant";
import { saveItemToDatabase } from "../../api/mutation";
import LeadRightTopbar from "./LeadRightTopbar";
import LeadSelectBar from "./LeadSelectBar";
import RecentSearches from "./RecentSearches";
import { toast } from "react-toastify";
import useCreditDeduction from "../../hooks/useCreditDeduction";
import { useSearchParams } from "react-router-dom";
import { formatContacts } from "../../utils/contactFormatter";

const BASE_URL = API_CONFIG.API_ENDPOINT;

const fetchData = async (filters, excludedFilters, viewType) => {
  const response = await axios.post(
    `${BASE_URL}/api/search`,
    { filters, excludedFilters, viewType },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Cookies.get("accessToken")}`,
      },
    }
  );

  if (!response.status === 200) {
    throw new Error("Failed to fetch data");
  }
  //console.log("hey",response.data);
  // Adapter: Handle case where server returns old format (flat total) instead of counts object
  if (response.data.total !== undefined && !response.data.counts) {
    console.warn("Received stale API response (Server restart required for 'Saved' counts). Adapting...");
    response.data.counts = {
      total: response.data.total,
      saved: 0, // Cannot know saved count without server update
      new: response.data.total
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
  const { filters, excludedFilters, totalFiltersApplied, setIsDataLoading, setInitialFilters } = useStore();
  const [visibleEmails, setVisibleEmails] = useState({});
  const [visiblePhoneNumber, setVisiblePhoneNumber] = useState({});
  const [loadingItemId, setLoadingItemId] = useState(null);
  const [searchParams] = useSearchParams();

  const savedSearchId = searchParams.get("savedSearchId");

  // Use the credit deduction hook
  const { deductCredit, isLoading: isCreditDeducting } = useCreditDeduction();

  const { data, error, isLoading } = useQuery({
    queryKey: ["data", filters, excludedFilters],
    queryFn: () => fetchData(filters, excludedFilters),
    keepPreviousData: true,
  });

  useEffect(() => {
    setIsDataLoading(isLoading);
  }, [isLoading, setIsDataLoading]);

  // Read shareState from URL on mount and initialize filters
  useEffect(() => {
    const shareState = searchParams.get("shareState");
    if (shareState) {
      try {
        const decodedState = JSON.parse(decodeURIComponent(atob(shareState)));
        if (decodedState.filters || decodedState.excludedFilters) {
          setInitialFilters(decodedState.filters || {}, decodedState.excludedFilters || {});
        }
      } catch (error) {
        console.error("Failed to parse shared state from URL:", error);
      }
    }
  }, []); // Only run once on mount

  // Format contacts using the data mapping layer
  const formattedContacts = data?.results ? formatContacts(data.results) : [];

  const saveMutation = useMutation({
    mutationFn: saveItemToDatabase,
    onSuccess: () => {
      // queryClient.invalidateQueries({ queryKey: ["savedData"] });
    },
    onError: (error) => {
      console.error("Error:", error);
    },
  });

  const handleEmailClick = async (id) => {
    setLoadingItemId(id);
    try {
      await saveMutation.mutateAsync({ savedItems: id });
      await deductCredit({ type: "email" });
      setVisibleEmails((prev) => ({
        ...prev,
        [id]: !prev[id],
      }));
    } catch (error) {
      toast.error(error.response.data.message);
      console.error("Error handling email click:", error);
    } finally {
      setLoadingItemId(null);
    }
  };

  const handlePhoneClick = async (id) => {
    try {
      await saveMutation.mutateAsync({ savedItems: id });
      await deductCredit({ type: "phone" });
      setVisiblePhoneNumber((prev) => ({
        ...prev,
        [id]: !prev[id],
      }));
    } catch (error) {
      toast.error(error.response.data.message);
      console.error("Error handling phone click:", error);
    }
  };



  return (
    <div className="w-[94vw] mx-3 md:mx-4 mt-3 overflow-y-hidden right-company-section">
      <LeadRightTopbar data={data} isLoading={isLoading} />
      <LeadSelectBar data={data} />
      <div className="lead-table-div overflow-x-scroll border overflow-y-scroll border-gray-300 relative h-[60vh]">
        <LeadTable
          handleMouseEnter={handleMouseEnter}
          handleMouseLeave={handleMouseLeave}
          data={formattedContacts}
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
