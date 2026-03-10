import { useEffect, useState } from "react";
import axios from "axios";
import useStore from "../../store/store";
import API_CONFIG from "../../utils/apiConstant";

const CONTACT_FILTERS = [
  { label: "My contacts", value: "my" },
  { label: "All emails", value: "all" },
  { label: "Valid emails", value: "valid" },
  { label: "Accept all emails", value: "accept_all" },
  { label: "No emails", value: "no_email" },
  { label: "No list", value: "no_list" },
];

function ContactSidebar() {
  const {
    contactFilter,
    contactListId,
    setContactFilter,
    setContactSearchQuery,
    setContactListId,
  } = useStore();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterValue, setFilterValue] = useState("");
  const [isListsOpen, setIsListsOpen] = useState(false);
  const [lists, setLists] = useState([]);
  const BASE_URL = API_CONFIG.API_ENDPOINT;

  useEffect(() => {
    if (!isListsOpen) return;

    const fetchLists = async () => {
      try {
        const res = await axios.get(`${BASE_URL}/api/list`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
        });

        if (res.status === 200) {
          setLists(res.data);
        }
      } catch (err) {
        console.error("Failed to load lists", err);
      }
    };

    fetchLists();
  }, [isListsOpen, BASE_URL]);

  const selectFilter = (value) => {
    setContactFilter(value);
    setContactSearchQuery("");
    setContactListId(null);
    setFilterValue("");
    setIsFilterOpen(false);
    setIsListsOpen(false);
  };

  const applySearchFilter = (value) => {
    setContactFilter("custom");
    setContactSearchQuery(value);
    setContactListId(null);
    setFilterValue(value);
  };

  const applyListFilter = (listId) => {
    setContactFilter("list");
    setContactListId(listId);
    setContactSearchQuery("");
  };

  return (
    <div className="w-[270px] ml-3 hidden sm:block bg-white mt-4 h-[80vh]">
      <div className="overflow-y-scroll h-full">
        {CONTACT_FILTERS.map(({ label, value }) => {
          const isActive = contactFilter === value;
          return (
            <div
              key={value}
              className={
                "font-semibold transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer " +
                (isActive
                  ? "bg-sky-100 text-blue-500"
                  : "hover:bg-sky-100 hover:text-blue-500")
              }
              onClick={() => selectFilter(value)}
            >
              {label}
            </div>
          );
        })}

        <div className="mt-4">
          <div
            className={
              "font-semibold transition-colors duration-300 py-2 px-3 rounded-sm cursor-pointer " +
              (isFilterOpen
                ? "bg-sky-100 text-blue-500"
                : "hover:bg-sky-100 hover:text-sky-400")
            }
            onClick={() => {
              setIsFilterOpen((prev) => !prev);
              setIsListsOpen(false);
              selectFilter("custom");
            }}
          >
            Filter
          </div>
          {isFilterOpen && (
            <div className="mt-2 p-3 border border-gray-200 rounded-sm bg-white">
              <input
                value={filterValue}
                onChange={(e) => setFilterValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applySearchFilter(filterValue);
                }}
                className="w-full py-2 px-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="Search name or email..."
              />
              <button
                type="button"
                onClick={() => applySearchFilter(filterValue)}
                className="mt-2 w-full py-2 text-sm font-semibold text-white bg-sky-600 rounded hover:bg-sky-700"
              >
                Apply
              </button>
            </div>
          )}

          <div
            className="font-semibold hover:bg-sky-100 hover:text-sky-400 transition-colors duration-300 py-2 px-3 rounded-sm cursor-pointer"
            onClick={() => {
              const value = window.prompt(
                "Enter a filter keyword (name or email):",
              );
              if (value && value.trim()) {
                applySearchFilter(value.trim());
              }
            }}
          >
            Add filter
          </div>
        </div>
        <div className="mt-4">
          <div
            className={
              "font-semibold transition-colors duration-300 py-2 px-3 rounded-sm cursor-pointer " +
              (isListsOpen
                ? "bg-sky-100 text-blue-500"
                : "hover:bg-sky-100 hover:text-sky-400")
            }
            onClick={() => {
              setIsListsOpen((prev) => !prev);
              setIsFilterOpen(false);
            }}
          >
            Recent Lists
          </div>
          {isListsOpen && (
            <div className="mt-2 space-y-2">
              {lists.length === 0 ? (
                <div className="p-2 text-sm text-gray-500">No lists found.</div>
              ) : (
                lists.map((list) => {
                  const isActive = contactFilter === "list" && list._id === contactListId;
                  return (
                    <div
                      key={list._id}
                      className={
                        "flex justify-between items-center px-3 py-2 rounded-sm cursor-pointer " +
                        (isActive
                          ? "bg-sky-100 text-blue-500"
                          : "hover:bg-sky-100 hover:text-sky-400")
                      }
                      onClick={() => applyListFilter(list._id)}
                    >
                      <span className="text-sm">{list.name}</span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ContactSidebar;
