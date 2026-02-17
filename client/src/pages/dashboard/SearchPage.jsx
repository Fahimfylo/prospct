import MainLayout from "../../components/layout/MainLayout";
import LeadSearch from "../../components/search/LeadSearch";
import SearchHeader from "../../components/search/SearchHeader";

export default function SearchPage() {
  return (
    <MainLayout className="h-[100vh] bg-gray-50">
      <div className="z-20 w-full bg-gray-50" style={{ height: "100%" }}>
        <SearchHeader />

        <LeadSearch className="h-[100vh]" />
      </div>
    </MainLayout>
  );
}
