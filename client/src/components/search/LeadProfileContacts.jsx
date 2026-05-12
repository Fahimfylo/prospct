import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import API_CONFIG from "../../utils/apiConstant";
import { MdEmail } from "react-icons/md";
import { MoreVertical, Trash2 } from "lucide-react";
import useCreditDeduction from "../../hooks/useCreditDeduction";
import { ClipLoader } from "react-spinners";
import useStore from "../../store/store";
import { notifyContactDeleted, showToastIfPopupDisabled } from "../../utils/notificationHelper";

const BASE_URL = API_CONFIG.API_ENDPOINT;

// Format location from city and country
const formatLocation = (source) => {
  const city = source?.person_location_city || '';
  const country = source?.person_location_country || '';
  
  if (city && country) {
    return `${city}, ${country}`;
  }
  return city || country || 'Not Available';
};

export default function LeadProfileContacts({ dataItem, queryClient }) {
  const { deductCredit } = useCreditDeduction();
  const { incrementSavedCount } = useStore();
  const [activeTab, setActiveTab] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [allContacts, setAllContacts] = useState([]);
  const [savedContacts, setSavedContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [visibleEmails, setVisibleEmails] = useState({});
  const [loadingEmails, setLoadingEmails] = useState({});
  const [menuOpenId, setMenuOpenId] = useState(null);
  const [deletingContactId, setDeletingContactId] = useState(null);

  const fetchAllContacts = async () => {
    try {
      const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
      const res = await axios.post(
        `${BASE_URL}/api/search`,
        { filters: {}, excludedFilters: {}, viewType: "total" },
        { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
      );
      const rawItems = res.data?.results || [];
      console.log("[fetchAllContacts] Fetched", rawItems.length, "contacts");

      const normalized = rawItems.map((item) => {
        const source = item._source || item;
        return {
          id: item._id || source._id || Math.random().toString(36).slice(2),
          _id: item._id || source._id,
          name: source?.person_name || source?.name || "Unknown",
          title: source?.person_title || source?.title || "-",
          company: source?.organization_name || source?.company || "-",
          location: formatLocation(source),
          email: source?.person_email || source?.email || "-",
          is_saved: item.is_saved || false,
        };
      });

      setAllContacts(normalized);
    } catch (err) {
      console.error("Failed to fetch all contacts", err);
      setError("Failed to load all contacts.");
    }
  };

  const fetchSavedContacts = async () => {
    try {
      const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
      const res = await axios.get(`${BASE_URL}/api/saved/list`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const rawItems = res.data?.data || [];
      console.log("[fetchSavedContacts] Fetched", rawItems.length, "saved contacts");
      console.log("[fetchSavedContacts] Sample item:", rawItems[0]);

      const normalized = rawItems.map((item) => {
        const source = item.contactData?._source || item.contactData;
        const contactId = item.contactId;
        console.log("[fetchSavedContacts] Processing item - contactId:", contactId, "hasSource:", !!source);
        return {
          id: contactId || Math.random().toString(36).slice(2),
          _id: contactId,
          contactId: contactId, // This is the Elasticsearch ID needed for deletion
          name: source?.person_name || source?.name || "Unknown",
          title: source?.person_title || source?.title || "-",
          company: source?.organization_name || source?.company || "-",
          location: formatLocation(source),
          email: source?.person_email || source?.email || "-",
          is_saved: true,
        };
      });

      console.log("[fetchSavedContacts] Normalized sample:", normalized[0]);
      console.log("[fetchSavedContacts] Normalized count:", normalized.length);
      setSavedContacts(normalized);
    } catch (err) {
      console.error("Failed to fetch saved contacts", err);
      setError("Failed to load saved contacts.");
    }
  };

  useEffect(() => {
    setLoading(true);
    setError(null);

    const load = async () => {
      await Promise.all([fetchAllContacts(), fetchSavedContacts()]);
      setLoading(false);
    };

    load();
  }, []);

  const handleShowEmail = async (contactId) => {
    const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
    if (!token) {
      toast.error("Please log in to save contacts.");
      return;
    }

    setLoadingEmails((prev) => ({ ...prev, [contactId]: true }));
    try {
      // Check if contact is already saved by finding it in the contacts list
      const contact = allContacts.find(c => c._id === contactId || c.contactId === contactId);
      const hasEmail = contact?.email && contact.email !== "-";
      
      // Only save if not already saved
      if (contact && !contact.is_saved) {
        // Save the contact (without specifying a list)
        const saveResponse = await axios.post(
          `${BASE_URL}/api/saved/add`,
          { savedItems: [contactId], listNames: [] },
          { headers: { Authorization: `Bearer ${token}` } },
        );

        // Only increment count if the contact was newly saved (inserted)
        if (saveResponse.data?.inserted > 0) {
          incrementSavedCount(1);
        }

        // Invalidate query cache to refresh counts
        if (queryClient) {
          queryClient.invalidateQueries({ queryKey: ["data"] });
        }
      }

      // Only deduct credits if email is not already visible and has email
      const { isCreditRevealed, markCreditRevealed } = useStore.getState();
      if (!visibleEmails[contactId] && hasEmail && !isCreditRevealed(contactId, "email")) {
        await deductCredit({ type: "email", quantity: 1 });
        markCreditRevealed(contactId, "email");
      }
      setVisibleEmails((prev) => ({
        ...prev,
        [contactId]: true,
      }));
    } catch (error) {
      console.error("Failed to save or deduct credits:", error);
      toast.error(error?.response?.data?.message || "Failed to reveal email. Insufficient credits.");
    } finally {
      setLoadingEmails((prev) => ({ ...prev, [contactId]: false }));
    }
  };

  const handleDeleteContact = async (contactId) => {
    const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
    if (!token) {
      toast.error("Please log in to delete contacts.");
      return;
    }

    console.log("[handleDeleteContact] Attempting to delete contact:", contactId);
    setDeletingContactId(contactId);
    try {
      const response = await axios.delete(`${BASE_URL}/api/saved`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { contactIds: [contactId] },
      });
      
      console.log("[handleDeleteContact] Delete response:", response.data);
      const deletedCount = response.data?.deleted || 1;
      showToastIfPopupDisabled(`${deletedCount} contact deleted successfully.`);
      setMenuOpenId(null);
      
      // Refresh saved contacts list
      await fetchSavedContacts();
      
      // Invalidate query to refresh counts
      if (queryClient) {
        queryClient.invalidateQueries({ queryKey: ["data"] });
      }
      notifyContactDeleted(deletedCount);
    } catch (error) {
      console.error("[handleDeleteContact] Failed to delete saved contact:", error);
      console.error("[handleDeleteContact] Error response:", error.response?.data);
      const errorMessage = error?.response?.data?.error || error?.response?.data?.message || error?.message || "Failed to delete contact";
      toast.error(errorMessage);
    } finally {
      setDeletingContactId(null);
    }
  };

  const displayedContacts = useMemo(() => {
    const query = searchTerm.trim();
    let contacts = [];

    // Create a Set of saved contact IDs for quick lookup
    const savedContactIds = new Set(savedContacts.map(c => c._id));

    const isQuery = Boolean(query);
    if (isQuery) {
      contacts = (activeTab === "saved" ? savedContacts : allContacts).filter((c) =>
        [c.name, c.title, c.company, c.location]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
      );
    } else if (activeTab === "saved") {
      contacts = savedContacts;
    } else {
      contacts = allContacts;
    }

    // Format the current dataItem (person being viewed) - only add if it's in the all contacts tab
    if (activeTab === "all" && dataItem) {
      const currentPerson = {
        id: dataItem._id || dataItem._source?._id || "current",
        name: dataItem._source?.person_name || dataItem.person_name || "Unknown",
        title: dataItem._source?.person_title || dataItem.person_title || "-",
        company: dataItem._source?.organization_name || dataItem.organization_name || "-",
        location: formatLocation(dataItem._source || dataItem),
        email: dataItem._source?.person_email || dataItem.person_email || "-",
      };

      const matchesCurrent = [currentPerson.name, currentPerson.title, currentPerson.company, currentPerson.location]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase());

      if (!query || matchesCurrent) {
        contacts = [currentPerson, ...contacts.filter((c) => c.id !== currentPerson.id)];
      }
    }

    // Mark contacts as saved if their ID exists in savedContacts
    contacts = contacts.map(c => ({
      ...c,
      is_saved: c.is_saved || savedContactIds.has(c._id) || savedContactIds.has(c.id),
    }));

    // Default display limit for non-search mode
    if (!query && contacts.length > 25) {
      contacts = contacts.slice(0, 25);
    }

    return contacts;
  }, [activeTab, allContacts, savedContacts, searchTerm, dataItem]);

  return (
    <div className="user-profile flex-1 overflow-y-auto pb-[80px]">
      <div className="flex justify-between items-center w-full border-b border-gray-200">
        <button
          className={`w-1/2 py-2 font-semibold text-sm ${
            activeTab === "all" ? "text-blue-500 border-b-2 border-blue-500" : "text-gray-600"
          }`}
          onClick={() => setActiveTab("all")}
        >
          All contacts
        </button>
        <button
          className={`w-1/2 py-2 font-semibold text-sm ${
            activeTab === "saved" ? "text-blue-500 border-b-2 border-blue-500" : "text-gray-600"
          }`}
          onClick={() => setActiveTab("saved")}
        >
          Saved contacts
        </button>
      </div>

      <div className="mt-4 px-4">
        <div className="flex items-center mb-3 gap-2">
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, title, company, or location"
            className="w-full px-2 py-2 text-gray-800 border border-gray-300 rounded-sm outline-none"
          />
          <button
            className="px-3 py-2 bg-blue-500 text-white rounded disabled:opacity-50"
            disabled={loading}
            onClick={() => setSearchTerm("")}
          >
            Clear
          </button>
        </div>

        {loading ? (
          <div className="text-center py-10 text-gray-500">Loading contacts...</div>
        ) : error ? (
          <div className="text-center py-10 text-red-500">{error}</div>
        ) : displayedContacts.length === 0 ? (
          <div className="text-center py-10 text-gray-500">No contacts found.</div>
        ) : (
          <div className="space-y-3">
            {displayedContacts.map((contact) => (
              <div
                key={contact.id}
                className="p-3 border border-gray-200 rounded hover:bg-gray-50 relative"
              >
                {/* 3-dot menu - only show in saved tab */}
                {activeTab === "saved" && (
                  <div className="absolute top-2 right-2">
                    <button
                      onClick={() => setMenuOpenId(menuOpenId === contact.id ? null : contact.id)}
                      className="p-1 hover:bg-gray-100 rounded"
                    >
                      <MoreVertical size={16} className="text-gray-500" />
                    </button>
                    {menuOpenId === contact.id && (
                      <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded shadow-lg z-10 w-32">
                        <button
                          onClick={() => {
                            console.log("[Delete Button Clicked] Contact object:", contact);
                            console.log("[Delete Button Clicked] Contact.contactId:", contact.contactId);
                            handleDeleteContact(contact.contactId);
                          }}
                          disabled={deletingContactId === contact.contactId}
                          className="w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 disabled:opacity-50"
                        >
                          {deletingContactId === contact.contactId ? (
                            <ClipLoader color="#dc2626" size={12} />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          {deletingContactId === contact.contactId ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Name & Avatar */}
                <div className="flex items-center gap-2 mb-2">
                  <div className="relative w-6 h-6 flex-shrink-0">
                    <img
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(contact.name || "Not Available")}&background=random`}
                      alt="Avatar"
                      className="w-full h-full rounded-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.nextElementSibling.style.display = 'flex';
                      }}
                    />
                    <div className="hidden items-center justify-center w-full h-full bg-blue-50 text-blue-600 rounded-full font-bold text-[10px]">
                      {(contact.name || "Not Available").charAt(0).toUpperCase()}
                    </div>
                  </div>
                  <div className="font-semibold text-sm">
                    {contact.name}
                  </div>
                </div>

                {/* Job Title */}
                <div className="text-xs text-gray-700 mb-1">
                  {contact.title}
                </div>

                {/* Company */}
                <div className="text-xs text-gray-600 mb-1">
                  {contact.company}
                </div>

                {/* Location */}
                <div className="text-xs text-gray-600 mb-2">
                  {contact.location}
                </div>

                {/* Email */}
                <div className="flex items-center gap-2">
                  <MdEmail className="text-gray-400" size={14} />
                  {activeTab === "saved" || contact.is_saved ? (
                    <span className="text-xs text-gray-500">{contact.email}</span>
                  ) : visibleEmails[contact.id] ? (
                    <span className="text-xs text-gray-500">{contact.email}</span>
                  ) : loadingEmails[contact.id] ? (
                    <ClipLoader color="#0570B9" size={12} />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleShowEmail(contact.id)}
                      className="text-xs text-blue-500 hover:underline"
                    >
                      Show email
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

LeadProfileContacts.propTypes = {
  dataItem: PropTypes.shape({
    _id: PropTypes.string,
    person_name: PropTypes.string,
    person_title: PropTypes.string,
    organization_name: PropTypes.string,
    person_email: PropTypes.string,
    _source: PropTypes.shape({
      _id: PropTypes.string,
      person_name: PropTypes.string,
      person_title: PropTypes.string,
      organization_name: PropTypes.string,
      person_email: PropTypes.string,
      person_location_city: PropTypes.string,
      person_location_country: PropTypes.string,
    }),
  }),
};