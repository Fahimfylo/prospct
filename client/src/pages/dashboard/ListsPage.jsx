import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../utils/apiConstant";
import { toast } from "react-toastify";
import { deleteList } from "../../api/mutation";

import ListsHeader from "../../components/lists/ListsHeader";
import ListsSidebar from "../../components/lists/ListsSidebar";
import ListsContainer from "../../components/lists/ListsContainer";
import MainLayout from "../../components/layout/MainLayout";
import { useEffect, useState } from "react";

const BASE_URL = API_CONFIG.API_ENDPOINT;

function ListsPage() {
  const [lists, setLists] = useState([]);

  const fetchLists = async () => {
    try {
      const token =
        localStorage.getItem("accessToken") || Cookies.get("accessToken");

      const response = await axios.get(`${BASE_URL}/api/list`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 200) {
        setLists(response.data);
      }
    } catch (err) {
      console.error("Failed to fetch lists:", err);
      toast.error("Failed to load lists");
    }
  };

  useEffect(() => {
    fetchLists();
  }, []);

  // DELETE SINGLE LIST
  const handleDeleteList = (listId) => {
    toast.info(
      <div className="p-1">
        <p className="text-md font-semibold text-white tracking-tight">
          Are you sure you want to delete this list?
        </p>

        <div className="flex gap-2 justify-end mt-5">
          <button
            onClick={() => toast.dismiss()}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-600 bg-gray-200 hover:bg-slate-50 rounded-md transition-all"
          >
            Cancel
          </button>

          <button
            onClick={async () => {
              toast.dismiss();

              try {
                await deleteList(listId);

                toast.success("List deleted");

                await fetchLists();
              } catch (err) {
                console.error("Failed to delete list:", err);

                const message =
                  err.response?.data?.message ||
                  err.response?.data?.error ||
                  err.message ||
                  "Unable to delete list";

                toast.error(message);
              }
            }}
            className="px-4 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-700 rounded-md shadow-sm transition-all active:scale-95"
          >
            Confirm
          </button>
        </div>
      </div>,
      { autoClose: false, icon: false },
    );
  };

  // DELETE ALL LISTS
  const handleDeleteAll = () => {
    if (lists.length === 0) return;

    toast.info(
      <div className="p-1">
        <p className="text-md font-semibold text-white tracking-tight">
          Delete all lists? This action cannot be undone.
        </p>

        <div className="flex gap-2 justify-end mt-5">
          <button
            onClick={() => toast.dismiss()}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-600 bg-gray-200 hover:bg-slate-50 rounded-md transition-all"
          >
            Cancel
          </button>

          <button
            onClick={async () => {
              toast.dismiss();

              try {
                await Promise.all(lists.map((list) => deleteList(list._id)));

                toast.success("All lists deleted");

                await fetchLists();
              } catch (err) {
                console.error("Failed to delete all lists:", err);

                const message =
                  err.response?.data?.message ||
                  err.response?.data?.error ||
                  err.message ||
                  "Unable to delete all lists";

                toast.error(message);
              }
            }}
            className="px-4 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-700 rounded-md shadow-sm transition-all active:scale-95"
          >
            Confirm
          </button>
        </div>
      </div>,
      { autoClose: false, icon: false },
    );
  };

  return (
    <MainLayout>
      <section className="text-[#000000a6] text-sm w-full">
        <ListsHeader />

        <div className="flex bg-[#f7f8fa] overflow-y-hidden w-full">
          <ListsSidebar />

          <ListsContainer
            data={lists}
            onDelete={handleDeleteList}
            onDeleteAll={handleDeleteAll}
          />
        </div>
      </section>
    </MainLayout>
  );
}

export default ListsPage;
