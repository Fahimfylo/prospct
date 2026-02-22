// src/components/search/SavedSearches.jsx
import { Bookmark, EllipsisVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "react-toastify";

const SavedSearches = ({ searches = [] }) => {
  const [openMenuId, setOpenMenuId] = useState(null);

  const handleBookmarkClick = (e, title) => {
    e.stopPropagation();
    // Since it's already saved, clicking the bookmark "Removes" it
    toast.info("Removed");
  };

  const handleDelete = (e, title) => {
    e.stopPropagation();
    toast.error("Deleted");
    setOpenMenuId(null);
  };

  return (
    <ul className="space-y-2 flex-1">
      {searches.length === 0 ? (
        <div className="flex items-center justify-center h-[150px] text-gray-400">
          No saved searches found
        </div>
      ) : (
        searches.map((search, index) => {
          const itemId = search._id || index;
          const filterEntries = Object.entries(
            search?.searchParams?.filters || {},
          );
          const displayText =
            filterEntries.length > 0
              ? filterEntries
                  .map(([key, value]) => `${key}: ${value}`)
                  .join(", ")
              : search.title || "Unnamed Search";

          const date = search?.date || search?.createdAt;

          return (
            <li
              key={itemId}
              className="relative flex items-center group justify-between border-b border-gray-200 py-3 cursor-pointer hover:bg-gray-50 transition-colors"
            >
              <div className="flex-1 pr-4">
                <div className="font-medium text-gray-700 text-sm group-hover:text-blue-500 truncate">
                  {displayText}
                </div>
                <div className="text-xs text-gray-400 mt-1">
                  {date ? new Date(date).toLocaleDateString() : "No date"}
                </div>
              </div>

              <div className="flex items-center text-gray-400 gap-2">
                {/* Active Bookmark (Blue) */}
                <Bookmark
                  size={18}
                  className="text-blue-500 fill-blue-500 hover:text-blue-600 transition-colors cursor-pointer"
                  onClick={(e) => handleBookmarkClick(e, displayText)}
                />

                {/* 3 Dots Menu */}
                <div className="relative">
                  <EllipsisVertical
                    size={18}
                    className="hover:text-blue-600 transition-colors cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(openMenuId === itemId ? null : itemId);
                    }}
                  />
                  {openMenuId === itemId && (
                    <div className="absolute right-0 mt-2 w-32 bg-white border border-gray-200 rounded shadow-lg z-50">
                      <button
                        onClick={(e) => handleDelete(e, displayText)}
                        className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 gap-2"
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })
      )}
    </ul>
  );
};

export default SavedSearches;
