import MainLayout from "../../components/layout/MainLayout";
import LeadSearch from "../../components/search/LeadSearch";
import SearchHeader from "../../components/search/SearchHeader";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import useStore from "../../store/store";
import { getSharedSearchState } from "../../api/mutation";
import { decodeStateFromUrl } from "../../utils/shareableUrl";

export default function SearchPage() {
  const { setInitialFilters, setFilters, resetFilters } = useStore((state) => ({
    setInitialFilters: state.setInitialFilters,
    setFilters: state.setFilters,
    resetFilters: state.resetFilters,
  }));
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    // Check for encoded state in URL (Direct Main URL sharing)
    const stateParam = searchParams.get("state");
    if (stateParam) {
      try {
        const decodedState = decodeStateFromUrl(stateParam);
        if (decodedState && decodedState.filters) {
          setInitialFilters(decodedState.filters, decodedState.excludedFilters || {});
          
          // Remove the state param from URL after applying
          const newParams = new URLSearchParams(searchParams);
          newParams.delete("state");
          setSearchParams(newParams);
          return;
        }
      } catch (error) {
        console.error("Failed to decode state from URL:", error);
        toast.error("Could not load the shared search state.");
      }
    }

    // Check for short link (database-backed sharing)
    const shareId = searchParams.get("s");
    if (shareId) {
      (async () => {
        try {
          const { filters, excludedFilters } = await getSharedSearchState(shareId);
          setInitialFilters(filters, excludedFilters);

          // Apply any explicit pagination params (page/limit) from the shared URL
          const pageParam = searchParams.get("page");
          const limitParam = searchParams.get("limit");
          if (pageParam) {
            setFilters("currentPage", Number(pageParam));
          }
          if (limitParam) {
            setFilters("limit", Number(limitParam));
          }

          // Remove only the share param from URL (keep any page/limit query params)
          const newParams = new URLSearchParams(searchParams);
          newParams.delete("s");
          setSearchParams(newParams);
        } catch (error) {
          console.error("Failed to apply shared search state:", error);
          toast.error("Could not load shared search settings.");
        }
      })();

      return;
    }

    const listName = searchParams.get("list");
    if (listName) {
      // Reset any existing filters and apply list filter
      if (resetFilters) resetFilters();
      setFilters("list", listName);

      // Remove the list param from the URL after applying
      const newParams = new URLSearchParams(searchParams);
      newParams.delete("list");
      setSearchParams(newParams);
    }
  }, [
    searchParams,
    setFilters,
    setInitialFilters,
    resetFilters,
    setSearchParams,
  ]);

  return (
    <MainLayout className="h-[100vh] bg-gray-50">
      <div className="z-20 w-full bg-gray-50" style={{ height: "100%" }}>
        <SearchHeader />

        <LeadSearch className="h-[100vh]" />
      </div>
    </MainLayout>
  );
}
