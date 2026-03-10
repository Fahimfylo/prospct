import { Mail } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import ContactPagination from "./ContactPagination";
import EditColumns from "./EditColumns";
import CreateNewProperty from "./CreateNewProperty";
import ExportContacts from "./ExportContacts";
import CreateNewContact from "./CreateNewContact";
import API_CONFIG from "../../utils/apiConstant";
import useStore from "../../store/store";
import { formatContact } from "../../utils/contactFormatter";

const BASE_URL = API_CONFIG.API_ENDPOINT;

function ContactsContainer() {
  const {
    contactFilter,
    contactSearchQuery,
    contactListId,
    checkedItems,
    toggleCheckedItems,
    toggleAllCheckedItems,
  } = useStore();
  const [page, setPage] = useState(1);
  const perPage = 10;

  const {
    data: response,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["savedContacts"],
    queryFn: async () => {
      const res = await axios.get(`${BASE_URL}/api/saved/list`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      });
      if (res.status !== 200) {
        throw new Error("Failed to fetch saved contacts");
      }
      return res.data;
    },
    staleTime: 60_000,
  });

  const savedItems = useMemo(() => response?.data || [], [response?.data]);

  const formattedContacts = useMemo(() => {
    return savedItems
      .map((saved) => {
        const raw = saved?.contactId || saved?.itemId || saved;
        const formatted = raw ? formatContact(raw) : null;
        if (!formatted) return null;

        // Ensure we can filter by saved status / list membership
        return {
          ...formatted,
          is_saved: true,
          listIds: saved.listIds || [],
        };
      })
      .filter(Boolean);
  }, [savedItems]);

  const filteredContacts = useMemo(() => {
    if (!contactFilter || contactFilter === "all") return formattedContacts;

    return formattedContacts.filter((contact) => {
      switch (contactFilter) {
        case "my":
          return contact.is_saved;
        case "valid":
          return !!contact.email && contact.email.includes("@");
        case "accept_all":
          return (
            contact.emailStatus === "accept_all" ||
            contact.emailStatus === "accept all"
          );
        case "no_email":
          return !contact.email;
        case "no_list":
          return (contact.listIds || []).length === 0;
        case "custom": {
          if (!contactSearchQuery?.trim()) return true;
          const query = contactSearchQuery.trim().toLowerCase();
          return (
            contact.name?.toLowerCase().includes(query) ||
            contact.email?.toLowerCase().includes(query)
          );
        }
        case "list":
          if (!contactListId) return true;
          return (contact.listIds || [])
            .map((id) => String(id))
            .includes(String(contactListId));
        default:
          return true;
      }
    });
  }, [formattedContacts, contactFilter, contactSearchQuery, contactListId]);

  const totalPages = Math.max(1, Math.ceil(filteredContacts.length / perPage));
  const paginatedContacts = filteredContacts.slice(
    (page - 1) * perPage,
    page * perPage,
  );

  // Ensure pagination resets when filter criteria change
  // (so the UI does not show empty page after switching filters)
  useEffect(() => {
    setPage(1);
  }, [contactFilter, contactSearchQuery, contactListId]);

  const allChecked =
    paginatedContacts.length > 0 &&
    paginatedContacts.every((contact) =>
      checkedItems.some((item) => item._id === contact._id),
    );

  const handleToggleAll = () => {
    toggleAllCheckedItems(allChecked ? [] : paginatedContacts);
  };

  const handleToggleRow = (contact) => {
    toggleCheckedItems(contact);
  };

  return (
    <div className="mx-4 w-full py-4 h-full overflow-y-auto">
      <div className="overflow-x-auto">
        <table className="border border-gray-300 bg-white min-w-[900px]">
          <thead>
            <tr>
              <th className="border w-16 py-3 px-5 text-center">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={handleToggleAll}
                />
              </th>
              <th className="border w-[240px] py-3 px-4 text-start">Name</th>
              <th className="border w-[220px] py-3 px-4 text-start">Email</th>
              <th className="border w-[220px] py-3 px-4 text-start">Job Title</th>
              <th className="border w-[220px] py-3 px-4 text-start">Company</th>
              <th className="border w-[220px] py-3 px-4 text-start">Location</th>
              <th className="border w-[220px] py-3 px-4 text-start">Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={7} className="text-center py-12">
                  Loading contacts...
                </td>
              </tr>
            )}
            {error && (
              <tr>
                <td colSpan={7} className="text-center py-12 text-red-600">
                  Error loading contacts.
                </td>
              </tr>
            )}
            {!isLoading && !error && paginatedContacts.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center py-12 text-gray-500">
                  No contacts to display.
                </td>
              </tr>
            )}
            {paginatedContacts.map((contact) => {
              const isChecked = checkedItems.some(
                (item) => item._id === contact._id,
              );
              return (
                <tr key={contact._id} className="hover:bg-gray-50">
                  <td className="border w-16 text-center">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleRow(contact)}
                    />
                  </td>
                  <td className="border w-80 py-2 px-4">
                    <div className="flex items-center">
                      <div className="w-8 h-8 bg-green-200 text-green-800 rounded-full flex items-center justify-center mr-2">
                        {contact.initials}
                      </div>
                      <span>{contact.name}</span>
                    </div>
                  </td>
                  <td className="border w-80 py-3 px-4">
                    <div className="flex items-center">
                      <Mail size={16} className="mr-2 text-green-500" />
                      <span>{contact.email || "—"}</span>
                    </div>
                  </td>
                  <td className="border w-80 py-2 px-4">{contact.title}</td>
                  <td className="border w-80 py-2 px-4">
                    <div className="flex items-center">
                      <div className="w-8 h-8 bg-green-200 text-green-800 rounded-full flex items-center justify-center mr-2">
                        {contact.companyInitials}
                      </div>
                      <span>{contact.company}</span>
                    </div>
                  </td>
                  <td className="border w-80 py-2 px-4">{contact.location}</td>
                  <td className="border w-80 py-2 px-4">
                    {contact.emailStatus || "unknown"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ContactPagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
      <EditColumns />
      <CreateNewProperty />
      <ExportContacts />
      <CreateNewContact />
    </div>
  );
}

export default ContactsContainer;
