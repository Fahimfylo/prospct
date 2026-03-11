import { Mail } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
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

  const cachedSavedContacts = (() => {
    try {
      const raw = localStorage.getItem("savedContactsCache");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const { isLoggedIn } = useStore();

  const {
    data: response,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["savedContacts"],
    queryFn: async () => {
      const token =
        localStorage.getItem("accessToken") || Cookies.get("accessToken");

      const res = await axios.get(`${BASE_URL}/api/saved/list`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status !== 200) {
        throw new Error("Failed to fetch saved contacts");
      }

      try {
        localStorage.setItem("savedContactsCache", JSON.stringify(res.data));
      } catch {
        // ignore localStorage failures
      }

      return res.data;
    },
    enabled: isLoggedIn,
    staleTime: 5 * 60_000, // 5 min
    cacheTime: 30 * 60_000, // 30 min
    keepPreviousData: true,
    refetchOnWindowFocus: false,
    initialData: cachedSavedContacts,
  });

  const savedItems = useMemo(() => {
    if (!response) return [];

    // Backend returns either: { data: [items], totalSavedItems }
    // or in some cases it might return the array directly.
    if (Array.isArray(response)) return response;
    if (Array.isArray(response.data)) return response.data;

    return [];
  }, [response]);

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
          createdAt: saved.createdAt || saved.updatedAt || null,
          source:
            raw._index ||
            raw._type ||
            raw._source?.source ||
            raw._source?.person_source ||
            raw._source?.organization_source ||
            "unknown",
        };
      })
      .filter(Boolean);
  }, [savedItems]);

  const filteredContacts = useMemo(() => {
    if (!contactFilter) return formattedContacts;

    return formattedContacts.filter((contact) => {
      switch (contactFilter) {
        case "all":
          // Show all leads (verified/unverified) — the UI will still render only the Email column.
          return true;
        case "my":
          return contact.is_saved;
        case "valid":
          return !!contact.email && contact.email.includes("@");
        case "accept_all": {
          const status = String(contact.emailStatus || "").toLowerCase();
          return status.includes("accept") && status.includes("all");
        }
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

  const columns = [
    "Name",
    "Email",
    "Job Title",
    "Company",
    "Location",
    "Created at",
    "Source",
  ];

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
              {columns.map((column) => (
                <th
                  key={column}
                  className="border w-[220px] py-3 px-4 text-start"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={1 + columns.length} className="text-center py-12">
                  Loading contacts...
                </td>
              </tr>
            )}
            {error && (
              <tr>
                <td colSpan={1 + columns.length} className="text-center py-12 text-red-600">
                  Error loading contacts.
                </td>
              </tr>
            )}
            {!isLoading && !error && paginatedContacts.length === 0 && (
              <tr>
                <td colSpan={1 + columns.length} className="text-center py-12 text-gray-500">
                  <div>No contacts to display.</div>
                  {process.env.NODE_ENV === "development" && (
                    <div className="mt-2 text-xs text-gray-400">
                      Debug: {JSON.stringify(response, null, 2)}
                    </div>
                  )}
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
                  {columns.map((column) => {
                    switch (column) {
                      case "Name":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            <div className="flex items-center">
                              <div className="w-8 h-8 bg-green-200 text-green-800 rounded-full flex items-center justify-center mr-2">
                                {contact.initials}
                              </div>
                              <span>{contact.name}</span>
                            </div>
                          </td>
                        );
                      case "Email":
                        return (
                          <td key={column} className="border w-80 py-3 px-4">
                            <div className="flex items-center">
                              <Mail size={16} className="mr-2 text-green-500" />
                              <span>{contact.email || "—"}</span>
                            </div>
                          </td>
                        );
                      case "Job Title":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.title}
                          </td>
                        );
                      case "Company":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            <div className="flex items-center">
                              <div className="w-8 h-8 bg-green-200 text-green-800 rounded-full flex items-center justify-center mr-2">
                                {contact.companyInitials}
                              </div>
                              <span>{contact.company}</span>
                            </div>
                          </td>
                        );
                      case "Location":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.location}
                          </td>
                        );
                      case "Created at":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.createdAt
                              ? new Date(contact.createdAt).toLocaleString()
                              : "—"}
                          </td>
                        );
                      case "Source":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.source || "—"}
                          </td>
                        );
                      case "Status":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.emailStatus || "unknown"}
                          </td>
                        );
                      case "Phone":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.phone || "—"}
                          </td>
                        );
                      case "Employees":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.employees ?? "—"}
                          </td>
                        );
                      case "Industry":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.industry || "—"}
                          </td>
                        );
                      case "Keywords":
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact.keywords || "—"}
                          </td>
                        );
                      default:
                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            {contact[column.toLowerCase()] ?? "—"}
                          </td>
                        );
                    }
                  })}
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
