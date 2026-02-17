import ContactHeader from "../../components/contact/ContactHeader";
import ContactSidebar from "../../components/contact/ContactSidebar";
import ContactsContainer from "../../components/contact/ContactsContainer";
import MainLayout from "../../components/layout/MainLayout";

function ContactPage() {
  return (
    <MainLayout>
      <section className="text-[#000000a6] text-sm">
        <ContactHeader />

        <div
          id="contacts-section-div"
          className="flex bg-[#f7f8fa] overflow-y-hidden"
        >
          <ContactSidebar />
          <ContactsContainer />
        </div>
      </section>
    </MainLayout>
  );
}

export default ContactPage;
