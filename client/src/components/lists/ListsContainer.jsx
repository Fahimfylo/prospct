import { Trash2 } from "lucide-react";
import ListsPagination from "./ListsPagination";
import EditColumns from "../contact/EditColumns";
import CreateNewProperty from "../contact/CreateNewProperty";
import ExportContacts from "../contact/ExportContacts";
import CreateNewContact from "../contact/CreateNewContact";
import useStore from "../../store/store";

function ListsContainer({ data, folders = [], showAddListButton = false, onOpenAddListModal, onDelete, onDeleteAll, onUpdate }) {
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

  return (
    <div className="mx-4 w-full py-4 h-[100%] overflow-y-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="text-sm text-gray-600">
          {data.length} list{data.length !== 1 ? "s" : ""}
        </div>

        <div className="flex gap-2">
          {showAddListButton && (
            <button
              onClick={onOpenAddListModal}
              className="px-3 py-1.5 text-sm bg-sky-600 font-semibold text-white rounded hover:bg-sky-700 transition"
            >
              Add list to folder
            </button>
          )}

          {data.length > 0 && (
            <button
              onClick={handleDeleteAllLists}
              className="px-3 py-1.5 text-sm bg-red-500 font-semibold text-white rounded hover:bg-red-600 transition"
            >
              Delete all
            </button>
          )}
        </div>
      </div>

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
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="text-center py-12 text-gray-500"
                >
                  No lists found.
                </td>
              </tr>
            ) : (
              data.map((list) => (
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

      <ListsPagination />
      <EditColumns />
      <CreateNewProperty />
      <ExportContacts />
      <CreateNewContact />
    </div>
  );
}

export default ListsContainer;
