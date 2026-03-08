import MainLayout from "../../components/layout/MainLayout";
import LeadSearch from "../../components/search/LeadSearch";
import SearchHeader from "../../components/search/SearchHeader";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import useStore from "../../store/store";
import { getSharedSearchState } from "../../api/mutation";

export default function SearchPage() {
  const { setInitialFilters, setFilters } = useStore((state) => ({
    setInitialFilters: state.setInitialFilters,
    setFilters: state.setFilters,
  }));
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const shareId = searchParams.get("s");
    if (!shareId) return;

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
  }, [searchParams, setFilters, setInitialFilters, setSearchParams]);

  return (
    <MainLayout className="h-[100vh] bg-gray-50">
      <div className="z-20 w-full bg-gray-50" style={{ height: "100%" }}>
        <SearchHeader />

        <LeadSearch className="h-[100vh]" />
      </div>
    </MainLayout>
  );
}
