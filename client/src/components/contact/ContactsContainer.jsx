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
import EmptyPage from "../common/EmptyPage";
import API_CONFIG from "../../utils/apiConstant";
import useStore from "../../store/store";
import { formatContact } from "../../utils/contactFormatter";

const BASE_URL = API_CONFIG.API_ENDPOINT;

function ContactsContainer() {
  const {
    contactFilter,
    contactSearchQuery,
    contactListId,
    setContactFilter,
    setContactSearchQuery,
    setContactListId,
    checkedItems,
    toggleCheckedItems,
    toggleAllCheckedItems,
    clearCheckedItems,
    hasContactData,
    setHasContactData,
    totalSavedContacts,
    setTotalSavedContacts,
    setFilteredContactCount,
    visibleColumns,
  } = useStore();
  const [page, setPage] = useState(1);
  const perPage = 10;

  const { isLoggedIn } = useStore();

  const {
    data: response,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["savedContacts"],
    queryFn: async () => {
      const token =
        localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");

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
    staleTime: 0,
    gcTime: 5 * 60_000,
    refetchOnWindowFocus: true,
    // Don't use initialData - it causes stale cache issues
  });

  const savedItems = useMemo(() => {
    if (!response) return [];

    // Backend returns either: { data: [items], totalSavedItems }
    // or in some cases it might return the array directly.
    let items = [];
    if (Array.isArray(response)) {
      items = response;
    } else if (Array.isArray(response.data)) {
      items = response.data;
    }

    return items;
  }, [response]);

  // Update totalSavedContacts count in store for delete all functionality
  useEffect(() => {
    setTotalSavedContacts(savedItems.length);
  }, [savedItems, setTotalSavedContacts]);

  const formattedContacts = useMemo(() => {
    return savedItems
      .map((saved) => {
        // Use contactData from SavedContacts instead of populated contactId
        const raw = saved?.contactData || saved?.contactId || saved?.itemId || saved;
        const formatted = raw ? formatContact(raw) : null;
        if (!formatted) return null;

        // Normalize list IDs so list filters work reliably.
        const listIdsRaw =
          saved?.listIds ||
          (saved?.listId ? [saved.listId] : []) ||
          (Array.isArray(saved?.list) ? saved.list : saved?.list ? [saved.list] : []);
        const listIds = Array.isArray(listIdsRaw)
          ? listIdsRaw.map((id) => String(id))
          : [];

        return {
          ...formatted,
          is_saved: true,
          listIds,
          savedContactId: saved._id, // Use SavedContacts document _id for deletion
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
    if (!contactFilter) {
      return formattedContacts;
    }

    // When filtering by a list, use the normalized list IDs from formattedContacts.
    // If we can't find any members (e.g. list IDs are missing), fall back to showing all saved contacts.
    if (contactFilter === "list" && contactListId) {
      return formattedContacts.filter((contact) =>
        (contact.listIds || []).includes(String(contactListId)),
      );
    }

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

          // Supported filters: name,email,title,company,location
          // Format in sidebar: "field:value" (e.g. "name:john")
          const raw = contactSearchQuery.trim();
          const [field, ...rest] = raw.split(":");
          const value = rest.join(":").trim().toLowerCase();

          const fieldValue = (() => {
            switch (field?.toLowerCase()) {
              case "email":
                return contact.email;
              case "title":
                return contact.title;
              case "company":
                return contact.company;
              case "location":
                return contact.location;
              case "name":
              default:
                return contact.name;
            }
          })();

          // If the user provided multiple comma-separated values (e.g. "developer,designer"),
          // treat it as an OR match for job title/location.
          const terms = value
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);

          if (terms.length === 0) {
            return true;
          }

          const fieldString = String(fieldValue || "").toLowerCase();

          if (field === "title" || field === "location") {
            return terms.some((term) => fieldString.includes(term.toLowerCase()));
          }

          // For name/email/company, use single-term substring matching.
          return fieldString.includes(value);
        }
        default:
          return true;
      }
    });
  }, [formattedContacts, savedItems, contactFilter, contactSearchQuery, contactListId]);

  // Update filteredContactCount in store for header button visibility
  useEffect(() => {
    setFilteredContactCount(filteredContacts.length);
  }, [filteredContacts, setFilteredContactCount]);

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

  // Update store with data availability
  useEffect(() => {
    if (!isLoading && response !== undefined) {
      setHasContactData(savedItems.length > 0);
    }
  }, [isLoading, response, savedItems, setHasContactData]);

  const baseColumns =
    visibleColumns && visibleColumns.length
      ? visibleColumns
      : [
          "Name",
          "Email",
          "Job Title",
          "Company",
          "Location",
          "Phone",
          "Employees",
          "Industry",
          "Keywords",
        ];

  const columns = [...baseColumns, "Created at", "Source"];


  const allChecked =
    paginatedContacts.length > 0 &&
    paginatedContacts.every((contact) =>
      checkedItems.some((item) => item._id === contact._id),
    );

  const isContactEmpty = !isLoading && !error && paginatedContacts.length === 0;

  const handleToggleAll = () => {
    toggleAllCheckedItems(allChecked ? [] : paginatedContacts);
  };

  const handleToggleRow = (contact) => {
    toggleCheckedItems(contact);
  };

  if (isContactEmpty) {
    return (
      <div className="mx-4 w-full py-4 h-full overflow-y-auto">
        <EmptyPage
          title="No contacts to display."
          description="No saved contacts match your criteria. Try changing filters or add new contacts."
        />
      </div>
    );
  }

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
                      case "Keywords": {
                        const rawKeywords = contact.keywords || "";
                        const keywordString = Array.isArray(rawKeywords)
                          ? rawKeywords.join(", ")
                          : String(rawKeywords);
                        const maxLength = 40;
                        const truncated =
                          keywordString.length > maxLength
                            ? `${keywordString.slice(0, maxLength)}...`
                            : keywordString;

                        return (
                          <td key={column} className="border w-80 py-2 px-4">
                            <span
                              className="block max-w-[260px] truncate cursor-pointer text-ellipsis"
                              title={
                                keywordString
                                  ? `${keywordString} (click to view full)`
                                  : "No keywords"
                              }
                              onClick={() => {
                                if (keywordString.length > maxLength) {
                                  window.alert(keywordString);
                                }
                              }}
                            >
                              {keywordString ? truncated : "—"}
                            </span>
                          </td>
                        );
                      }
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
