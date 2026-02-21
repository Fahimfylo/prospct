import { Bookmark, EllipsisVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "react-toastify";

const RecentSearches = ({ searches = [] }) => {
  console.log(searches);
  const [openMenuId, setOpenMenuId] = useState(null);

  const handleSave = (e, title) => {
    e.stopPropagation();
    toast.success("Saved");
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
          No recent searches found
        </div>
      ) : (
        searches.map((search) => {
          const filterEntries = Object.entries(
            search?.searchParams?.filters || {},
          );
          const displayText =
            filterEntries.length > 0
              ? filterEntries
                  .map(([key, value]) => `${key}: ${value}`)
                  .join(", ")
              : search.title || "Custom Search";

          return (
            <li
              key={search._id}
              className="relative flex items-center group justify-between border-b border-gray-200 py-3 cursor-pointer hover:bg-gray-50 transition-colors"
            >
              <div className="flex-1 pr-4">
                <div className="font-medium text-gray-700 text-sm group-hover:text-blue-500 truncate">
                  {displayText}
                </div>
                <div className="text-xs text-gray-400 mt-1">
                  {new Date(search.createdAt).toLocaleString()}
                </div>
              </div>
              <div className="flex items-center text-gray-400 gap-2">
                <Bookmark
                  size={18}
                  className="hover:text-blue-600 transition-colors cursor-pointer"
                  onClick={(e) => handleSave(e, displayText)}
                />

                <div className="relative">
                  <EllipsisVertical
                    size={18}
                    className="hover:text-blue-600 transition-colors cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(
                        openMenuId === search._id ? null : search._id,
                      );
                    }}
                  />
                  {openMenuId === search._id && (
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

export default RecentSearches;
