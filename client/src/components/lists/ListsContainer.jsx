/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ListsPagination from "./ListsPagination";
import EditColumns from "../contact/EditColumns";
import CreateNewProperty from "../contact/CreateNewProperty";
import ExportContacts from "../contact/ExportContacts";
import CreateNewContact from "../contact/CreateNewContact";
import EmptyPage from "../common/EmptyPage";
import useStore from "../../store/store";

function ListsContainer({
  data,
  folders = [],
  selectedFolderId = null,
  showAddListButton = false,
  hasAnyData,
  isLoading = false,
  onOpenAddListModal,
  onOpenCreateList,
  onOpenCreateFolder,
  onDelete,
  onDeleteAll,
}) {
  const navigate = useNavigate();
  const { user, setContactFilter, setContactListId, setCompanyFilter, setCompanyListId } = useStore();
  const [listTypeFilter, setListTypeFilter] = useState("all");

  function formatDate(date) {
    const dateToFormat = new Date(date);
    const options = { month: "short", day: "numeric" };
    return new Intl.DateTimeFormat("en-US", options).format(dateToFormat);
  }

  const getListType = (list) => {
    const c = list.contactCount || 0;
    const co = list.companyCount || 0;
    if (c > 0 && co === 0) return "contacts";
    if (co > 0 && c === 0) return "companies";
    if (c > 0 && co > 0) return "mixed";
    return list.type || "empty";
  };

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

  // HANDLE LIST CLICK - Navigate to contacts or companies page based on list type
  const handleListClick = (list) => {
    const type = getListType(list);
    if (type === "companies") {
      setCompanyFilter("list");
      setCompanyListId(list._id);
      navigate("/companies");
    } else {
      setContactFilter("list");
      setContactListId(list._id);
      navigate("/contacts");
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
    let result = data;
    if (listTypeFilter !== "all") {
      result = result.filter((list) => getListType(list) === listTypeFilter || getListType(list) === "mixed");
    }
    if (searchTerm.trim()) {
      const lower = searchTerm.trim().toLowerCase();
      result = result.filter((list) => list.name?.toLowerCase().includes(lower));
    }
    return result;
  }, [data, searchTerm, listTypeFilter]);

  return (
    <div className="mx-4 w-full py-4 h-[100%] overflow-y-hidden">
      {/* Loading State */}
      {isLoading ? (
        <div className="flex items-center justify-center h-full">
          <div className="text-gray-500">Loading...</div>
        </div>
      ) : (
        <>
          {/* Type Tabs */}
          <div className="flex gap-1 mb-3">
            {["all", "contacts", "companies"].map((tab) => (
              <button
                key={tab}
                onClick={() => setListTypeFilter(tab)}
                className={`px-4 py-1.5 text-sm font-semibold rounded transition capitalize ${
                  listTypeFilter === tab
                    ? "bg-sky-600 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {tab === "all" ? "All" : tab === "contacts" ? "Contacts" : "Companies"}
              </button>
            ))}
          </div>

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
        <div className="mx-4 w-full py-4 h-[100%] overflow-y-hidden">
          <EmptyPage
            title={selectedFolderId ? "Folder is empty" : "No lists found"}
            description={
              selectedFolderId
                ? "This folder is empty. Add lists to see them here."
                : "Your workspace is empty. Start organizing by creating your first list or grouping them into folders."
            }
            actions={
              selectedFolderId
                ? [{ label: "Add list", onClick: onOpenAddListModal }]
                : [
                    {
                      label: "Create new list",
                      onClick: onOpenCreateList,
                      variant: "primary",
                    },
                    {
                      label: "New folder",
                      onClick: onOpenCreateFolder,
                      variant: "secondary",
                    },
                  ]
            }
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full bg-white border border-gray-300">
            <thead>
              <tr>
                <th className="w-8 px-4 py-3 border">
                  <input type="checkbox" />
                </th>
                <th className="border w-[230px] py-3 px-4 text-start">Name</th>
                <th className="border w-[100px] py-3 px-4 text-start">Items</th>
                <th className="border w-[110px] py-3 px-4 text-start">Type</th>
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
                  <td colSpan={8} className="py-10 text-center text-gray-500">
                    No lists found in this folder.
                  </td>
                </tr>
              ) : (
                filteredData.map((list) => (
                  <tr key={list._id} className="hover:bg-gray-50">
                    <td className="text-center border">
                      <input type="checkbox" />
                    </td>

                    <td className="px-4 py-3 border">
                      <button
                        onClick={() => handleListClick(list)}
                        className="text-sky-600 hover:text-sky-800 hover:underline font-medium"
                      >
                        {list.name}
                      </button>
                    </td>

                    <td className="px-4 py-3 text-center border">
                      {list.totalCount || 0}
                    </td>
                    <td className="px-4 py-3 border">
                      {(() => {
                        const t = getListType(list);
                        if (t === "contacts") return <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">Contacts</span>;
                        if (t === "companies") return <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">Companies</span>;
                        if (t === "mixed") return <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-medium">Mixed</span>;
                        return <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium">Empty</span>;
                      })()}
                    </td>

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
        </>
      )}
    </div>
  );
}

export default ListsContainer;
