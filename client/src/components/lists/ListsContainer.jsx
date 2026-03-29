import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import ListsPagination from "./ListsPagination";
import EditColumns from "../contact/EditColumns";
import CreateNewProperty from "../contact/CreateNewProperty";
import ExportContacts from "../contact/ExportContacts";
import CreateNewContact from "../contact/CreateNewContact";
import useStore from "../../store/store";

function ListsContainer({
  data,
  folders = [],
  selectedFolderId = null,
  showAddListButton = false,
  hasAnyData,
  onOpenAddListModal,
  onOpenCreateList,
  onOpenCreateFolder,
  onDelete,
  onDeleteAll,
}) {
  const { user } = useStore();

  function formatDate(date) {
    const dateToFormat = new Date(date);
    const options = { month: "short", day: "numeric" };
    return new Intl.DateTimeFormat("en-US", options).format(dateToFormat);
  }

  const getOwnerName = (list) => {
    const listUser = list?.userId;

    if (listUser && typeof listUser === "object") {
      const fullName =
        `${listUser?.firstName || ""} ${listUser?.lastName || ""}`.trim();
      return listUser?.username || fullName || listUser?.email || "Unknown";
    }

    const fullName = `${user?.firstName || ""} ${user?.lastName || ""}`.trim();
    return user?.username || fullName || user?.email || "Unknown";
  };

  // DELETE SINGLE LIST
  const handleDeleteList = (id) => {
    if (onDelete) {
      onDelete(id);
    }
  };

  // DELETE ALL LISTS
  const handleDeleteAllLists = () => {
    if (onDeleteAll) {
      onDeleteAll();
    }
  };

  const [searchTerm, setSearchTerm] = useState("");
  const hasData = data.length > 0;
  const hasAnyListData = typeof hasAnyData === "boolean" ? hasAnyData : hasData;
  const isFolderEmpty = !!selectedFolderId && data.length === 0;

  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const lower = searchTerm.trim().toLowerCase();
    return data.filter((list) => list.name?.toLowerCase().includes(lower));
  }, [data, searchTerm]);

  return (
    <div className="mx-4 w-full py-4 h-[100%] overflow-y-hidden">
      {/* Header */}
      {hasAnyListData && (
        <div className="flex flex-col gap-3 md:flex-row justify-end mb-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search lists"
              className="w-full sm:w-64 px-3 py-2 rounded border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={onOpenCreateList}
              className="px-3 py-1.5 text-sm bg-sky-600 font-semibold text-white rounded hover:bg-sky-700 transition"
            >
              Create list
            </button>
            {showAddListButton && (
              <button
                onClick={onOpenAddListModal}
                className="px-3 py-1.5 text-sm bg-sky-600 font-semibold text-white rounded hover:bg-sky-700 transition"
              >
                Add list to folder
              </button>
            )}

            {hasData && (
              <button
                onClick={handleDeleteAllLists}
                className="px-3 py-1.5 text-sm bg-red-500 font-semibold text-white rounded hover:bg-red-600 transition"
              >
                Delete all
              </button>
            )}
          </div>
        </div>
      )}

      {!hasAnyListData || isFolderEmpty ? (
        <div className="py-20 flex flex-center justify-center">
          <div className="max-w-md w-full mx-auto px-8 py-12 text-center bg-white border border-gray-100 rounded-2xl shadow-sm">
            {/* Icon Placeholder - Adds visual interest */}
            <div className="mx-auto w-16 h-16 bg-sky-50 rounded-full flex items-center justify-center mb-6">
              <svg
                className="w-8 h-8 text-sky-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01m-.01 4h.01"
                />
              </svg>
            </div>

            <h3 className="text-xl font-bold text-gray-900 tracking-tight">
              {selectedFolderId ? "Folder is empty" : "No lists found"}
            </h3>

            <p className="text-gray-500 mt-2 text-balance">
              {selectedFolderId
                ? "This folder is empty. Add lists to see them here."
                : "Your workspace is empty. Start organizing by creating your first list or grouping them into folders."}
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              {selectedFolderId ? (
                <button
                  onClick={onOpenAddListModal}
                  className="px-5 py-2.5 text-sm font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 shadow-md shadow-sky-100 transition-all active:scale-95"
                >
                  Add list
                </button>
              ) : (
                <>
                  <button
                    onClick={onOpenCreateList}
                    className="px-5 py-2.5 text-sm font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 shadow-md shadow-sky-100 transition-all active:scale-95"
                  >
                    Create new list
                  </button>

                  <button
                    onClick={onOpenCreateFolder}
                    className="px-5 py-2.5 text-sm font-medium bg-white text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all active:scale-95"
                  >
                    New folder
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-x-scroll">
          <table className="w-full bg-white border border-gray-300">
            <thead>
              <tr>
                <th className="w-8 px-4 py-3 border">
                  <input type="checkbox" />
                </th>
                <th className="border w-[230px] py-3 px-4 text-start">Name</th>
                <th className="border w-[70px] py-3 px-4 text-start">Size</th>
                <th className="border w-[150px] py-3 px-4 text-start">
                  Last updated
                </th>
                <th className="border w-[150px] py-3 px-4 text-start">Owner</th>
                <th className="border w-[150px] py-3 px-4 text-start">
                  Created at
                </th>
                <th className="border w-[100px] py-3 px-4 text-end">Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-500">
                    No lists found in this folder.
                  </td>
                </tr>
              ) : (
                filteredData.map((list) => (
                  <tr key={list._id} className="hover:bg-gray-50">
                    <td className="text-center border">
                      <input type="checkbox" />
                    </td>

                    <td className="px-4 py-3 border">{list.name}</td>

                    <td className="px-4 py-3 text-center border">3</td>

                    <td className="px-4 py-3 border">
                      {formatDate(list.updatedAt)}
                    </td>

                    <td className="px-4 py-3 border">{getOwnerName(list)}</td>

                    <td className="px-4 py-3 border">
                      {formatDate(list.createdAt)}
                    </td>

                    <td className="px-4 py-3 border text-right">
                      <button
                        onClick={() => handleDeleteList(list._id)}
                        className="text-red-500 hover:text-red-700 transition"
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {hasData && <ListsPagination />}
      <EditColumns />
      <CreateNewProperty />
      <ExportContacts />
      <CreateNewContact />
    </div>
  );
}

export default ListsContainer;
