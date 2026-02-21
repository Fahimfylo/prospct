// services/searchServices.js
import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../utils/apiConstant";

// Normal save
export const saveSearch = async (filters, excludedFilters) => {
  try {
    const response = await axios.post(
      `${API_CONFIG.API_ENDPOINT}/api/saved-search`,
      { searchName: "Custom Search", filters, excludedFilters },
      { headers: { Authorization: `Bearer ${Cookies.get("accessToken")}` } },
    );
    return response.status === 200;
  } catch (err) {
    console.error(err);
    throw err;
  }
};

// New: Save recent search
export const saveRecentSearch = async (filters, excludedFilters) => {
  try {
    // Convert filters object into a simple array of selected options
    const selectedOptions = Object.keys(filters).flatMap((key) => {
      if (!filters[key]) return [];
      if (key === "foundedYear") {
        const { minYear, maxYear } = filters[key];
        if (minYear || maxYear) return [`${minYear || ""}-${maxYear || ""}`];
        return [];
      }
      return filters[key];
    });

    if (selectedOptions.length === 0) return; // Nothing to save

    await axios.post(
      `${API_CONFIG.API_ENDPOINT}/api/recent-searches`,
      { filters: selectedOptions, excludedFilters },
      { headers: { Authorization: `Bearer ${Cookies.get("accessToken")}` } },
    );
  } catch (err) {
    console.error("Failed to save recent search:", err);
  }
};