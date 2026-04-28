import CompanyHeader from "../../components/company/CompanyHeader";
import CompanySidebar from "../../components/company/CompanySidebar";
import CompanyContainer from "../../components/company/CompanyContainer";
import MainLayout from "../../components/layout/MainLayout";

function CompanyPage() {
  return (
    <MainLayout>
      <section className="text-[#000000a6] text-sm w-full h-[calc(100vh-64px)] overflow-hidden">
        <CompanyHeader />

        <div
          id="Company-section-div w-full"
          className="flex bg-[#f7f8fa] h-full overflow-hidden w-full"
        >
          <CompanySidebar />
          <div className="flex-1 h-full overflow-hidden">
            <CompanyContainer />
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default CompanyPage;
