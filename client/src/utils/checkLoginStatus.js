import axios from "axios";
import Cookies from "js-cookie";
import useStore from "../store/store";
import API_CONFIG from "./apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

const checkLoginStatus = async () => {
  const { setIsLoggedIn, setUser } = useStore.getState();
  const accessToken = Cookies.get("accessToken");

  if (!accessToken) {
    setIsLoggedIn(false);
    return;
  }

  try {
    const response = await axios.post(
      `${BASE_URL}/api/auth/verify-token`,
      null,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (response.status === 200) {
      setIsLoggedIn(true);
      setUser(response.data.user);
    } else {
      setIsLoggedIn(false);
      setUser(null);
      Cookies.remove("accessToken");
    }
  } catch (error) {
    console.error("Error checking token validity:", error);
    setIsLoggedIn(false);
    setUser(null);
    Cookies.remove("accessToken");
  }
};

export default checkLoginStatus;
