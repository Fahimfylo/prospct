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
import { toast } from "react-toastify";
import useCreditDeduction from "../../hooks/useCreditDeduction";
import { useSearchParams } from "react-router-dom";
import { formatContacts } from "../../utils/contactFormatter";

const BASE_URL = API_CONFIG.API_ENDPOINT;

/* =====================================================
   ✅ FIXED: fetchData FUNCTION (was causing syntax error)
===================================================== */
const fetchData = async (filters, excludedFilters, viewType) => {
  const response = await axios.post(
    `${BASE_URL}/api/search`,
    { filters, excludedFilters, viewType },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Cookies.get("accessToken")}`,
      },
    },
  );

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
  const { filters, excludedFilters, setIsDataLoading, setInitialFilters } =
    useStore();

  const [visibleEmails, setVisibleEmails] = useState({});
  const [visiblePhoneNumber, setVisiblePhoneNumber] = useState({});
  const [loadingItemId, setLoadingItemId] = useState(null);
  const [searchParams] = useSearchParams();

  const { deductCredit, isLoading: isCreditDeducting } = useCreditDeduction();

  /* ===============================
     REACT QUERY
  =============================== */
  const { data, error, isLoading } = useQuery({
    queryKey: ["data", filters, excludedFilters],
    queryFn: () => fetchData(filters, excludedFilters, filters.viewType),
    keepPreviousData: true,
  });

  useEffect(() => {
    setIsDataLoading(isLoading);
  }, [isLoading, setIsDataLoading]);

  /* ===============================
     SHARE LINK RESTORE
  =============================== */
  useEffect(() => {
    const shareId = searchParams.get("s");

    if (!shareId) return;

    axios
      .get(`${BASE_URL}/api/search/share/${shareId}`)
      .then((res) => {
        if (res.data.filters || res.data.excludedFilters) {
          setInitialFilters(
            res.data.filters || {},
            res.data.excludedFilters || {},
          );
        }
      })
      .catch((error) => {
        console.error("Failed to fetch shared state:", error);
      });
  }, [searchParams, setInitialFilters]);

  /* ===============================
     FORMAT CONTACTS
  =============================== */
  const formattedContacts = data?.results ? formatContacts(data.results) : [];

  const saveMutation = useMutation({
    mutationFn: saveItemToDatabase,
  });

  /* ===============================
     ACTION HANDLERS
  =============================== */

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
      toast.error(error?.response?.data?.message);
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
      toast.error(error?.response?.data?.message);
    }
  };

  /* ===============================
     UI
  =============================== */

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
