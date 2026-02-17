import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

// Helper function to get the auth token
const getAuthToken = () => {
  return Cookies.get("adminAccessToken");
};

// API call to fetch total users
export const getTotalUsers = async () => {
  const token = getAuthToken();
  if (!token) {
    throw new Error("No token found, please log in.");
  }

  try {
    const response = await axios.get(`${BASE_URL}/api/users/countTotalUsers`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  } catch (error) {
    throw new Error("Error fetching total users: " + error.message);
  }
};

// API call to fetch total completed transactions
export const getTotalCompletedTransactions = async () => {
  const token = getAuthToken();
  if (!token) {
    throw new Error("No token found, please log in.");
  }

  try {
    const response = await axios.get(`${BASE_URL}/api/data/total-completed`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  } catch (error) {
    throw new Error(
      "Error fetching total completed transactions: " + error.message,
    );
  }
};

// API call to fetch subscription data
export const getSubscriptionData = async () => {
  const token = getAuthToken();
  if (!token) {
    throw new Error("No token found, please log in.");
  }

  try {
    const response = await axios.get(
      `${BASE_URL}/api/data/subscription-stats`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    return response.data;
  } catch (error) {
    throw new Error("Error fetching subscription data: " + error.message);
  }
};
