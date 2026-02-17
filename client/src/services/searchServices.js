import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../utils/apiConstant";

export const saveSearch = async (filters, excludedFilters) => {
  try {
    const response = await axios.post(
      `${API_CONFIG.API_ENDPOINT}/api/saved-search`,
      { searchName: "Custom Search", filters, excludedFilters },
      { headers: { Authorization: `Bearer ${Cookies.get("accessToken")}` } }
    );
    return response.status === 200;
  } catch (err) {
    console.error(err);
    throw err;
  }
};
