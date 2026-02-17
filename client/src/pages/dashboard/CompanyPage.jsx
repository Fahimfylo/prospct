import CompanyHeader from "../../components/company/CompanyHeader";
import CompanySidebar from "../../components/company/CompanySidebar";
import CompanyContainer from "../../components/company/CompanyContainer";
import MainLayout from "../../components/layout/MainLayout";

function CompanyPage() {
  return (
    <MainLayout>
      <section className="text-[#000000a6] text-sm w-full">
        <CompanyHeader />

        <div
          id="Company-section-div w-full"
          className="flex bg-[#f7f8fa] overflow-y-hidden w-full"
        >
          <CompanySidebar />
          <CompanyContainer />
        </div>
      </section>
    </MainLayout>
  );
}

export default CompanyPage;
