// src/api/mutations.js
import axios from "axios";

import API_CONFIG from "../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

// User registration
export const registerUser = async (user) => {
  try {
    const response = await axios.post(`${BASE_URL}/api/auth/register`, user, {
      headers: {
        "Content-Type": "application/json",
      },
    });
    if (response.status !== 201) {
      throw new Error("Failed to register user");
    }
    return response.data;
  } catch (error) {
    console.error("Error:", error);
    throw error;
  }
};

// Save Items to the Database
export const saveItemToDatabase = async ({ savedItems, listNames = [] }) => {
  // items: 5a04eef4f3e5bb609538b9fb
  const response = await axios.post(
    `${BASE_URL}/api/saved/add`,
    { savedItems, listNames },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
      },
    }
  );

  if (response.status !== 200) {
    throw new Error("Failed to save item");
  }

  return response.data;
};

// Credit deduction on various types
export const deductCredits = async ({ type, quantity }) => {
  try {
    const response = await axios.post(
      `${BASE_URL}/api/credits/deduct`,
      { type, quantity },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      }
    );

    if (response.status !== 200) {
      throw new Error("Failed to deduct credits");
    }

    return response.data;
  } catch (error) {
    console.error("Error deducting credits:", error);
    throw new Error(
      error.response?.data?.message || "Error deducting credits."
    );
  }
};

// List Save
export const saveList = async (list) => {
  try {
    const response = await axios.post(
      `${BASE_URL}/api/list/add`,
      { list },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      }
    );

    if (response.status !== 200) {
      throw new Error("Failed to save list");
    }

    return response.data;
  } catch (error) {
    console.error("Error:", error);
    throw error;
  }
};

// Save items in to the lists
export const saveItemToList = async (itemIds, listIds) => {
  try {
    const response = await axios.post(
      `${BASE_URL}/api/list/add-item`,
      { itemIds, listIds },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      }
    );

    if (response.status !== 200) {
      throw new Error("Failed to save item to list");
    }

    return response.data;
  } catch (error) {
    console.error("Error:", error);
    throw error;
  }
};

// Save search state for sharing
export const saveSearchShareState = async (filters, excludedFilters, visibleColumns) => {
  try {
    const response = await axios.post(
      `${BASE_URL}/api/search/share/save`,
      { filters, excludedFilters, visibleColumns },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      }
    );

    if (response.status !== 200) {
      throw new Error("Failed to save share state");
    }

    return response.data;
  } catch (error) {
    console.error("Error:", error);
    throw error;
  }
};

// Load shared search state (for deep linking)
export const getSharedSearchState = async (shareId) => {
  try {
    const response = await axios.get(`${BASE_URL}/api/search/share/${shareId}`);

    if (response.status !== 200) {
      throw new Error("Failed to load shared search state");
    }

    return response.data;
  } catch (error) {
    console.error("Error loading shared search state:", error);
    throw error;
  }
};

// Update user profile
export const updateUserProfile = async (userId, userData) => {
  try {
    const response = await axios.put(
      `${BASE_URL}/api/user/update/${userId}`,
      userData,
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      }
    );

    if (response.status !== 200) {
      throw new Error("Failed to update user profile");
    }

    return response.data;
  } catch (error) {
    console.error("Error updating user profile:", error);
    throw error;
  }
};
