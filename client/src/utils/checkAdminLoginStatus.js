import axios from "axios";
import useStore from "../store/store";
import API_CONFIG from "./apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

const checkAdminLoginStatus = async () => {
  const { setAdminIsLoggedIn, setAdmin } = useStore.getState();
  const adminAccessToken = localStorage.getItem("adminAccessToken");

  if (!adminAccessToken) {
    setAdminIsLoggedIn(false);
    return;
  }

  try {
    const response = await axios.post(
      `${BASE_URL}/api/auth/verify-admin-token`,
      null,
      {
        headers: {
          Authorization: `Bearer ${adminAccessToken}`,
        },
      }
    );

    if (response.status === 200) {
      setAdminIsLoggedIn(true);
      setAdmin(response.data.user);
    } else {
      setAdminIsLoggedIn(false);
      setAdmin(null);
      localStorage.removeItem("adminAccessToken");
    }
  } catch (error) {
    console.error("Error checking token validity:", error);
    setAdminIsLoggedIn(false);
    setAdmin(null);
    localStorage.removeItem("adminAccessToken");
  }
};

export default checkAdminLoginStatus;
