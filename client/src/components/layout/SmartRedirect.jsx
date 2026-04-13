import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";

/**
 * SmartRedirect - Checks both admin and user authentication
 * and redirects to the appropriate dashboard
 */
const SmartRedirect = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const adminToken = Cookies.get("adminAccessToken");
    const userToken = localStorage.getItem("userAccessToken");

    // User is logged in - redirect to user dashboard
    if (userToken) {
      navigate("/dashboard", { replace: true });
      return;
    }

    // Admin is logged in - redirect to admin dashboard
    if (adminToken) {
      navigate("/admin/dashboard", { replace: true });
      return;
    }

    // Neither is logged in - redirect to login
    navigate("/login", { replace: true });
  }, [navigate]);

  return null;
};

export default SmartRedirect;
