import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../utils/apiConstant";

import ListsHeader from "../../components/lists/ListsHeader";
import ListsSidebar from "../../components/lists/ListsSidebar";
import ListsContainer from "../../components/lists/ListsContainer";
import MainLayout from "../../components/layout/MainLayout";
import { useEffect, useState } from "react";

const BASE_URL = API_CONFIG.API_ENDPOINT;
function ListsPage() {
  const [lists, setLists] = useState([]);

  useEffect(() => {
    const fetchLists = async () => {
      const response = await axios.get(`${BASE_URL}/api/list`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Cookies.get("accessToken")}`,
        },
      });
      if (response.status === 200) {
        setLists(response.data);
      }
    };
    fetchLists();
  }, []);

  return (
    <MainLayout>
      <section className="text-[#000000a6] text-sm w-full">
        <ListsHeader />

        <div
          id="Lists-section-div w-full"
          className="flex bg-[#f7f8fa] overflow-y-hidden w-full"
        >
          <ListsSidebar />
          <ListsContainer data={lists} />
        </div>
      </section>
    </MainLayout>
  );
}

export default ListsPage;
