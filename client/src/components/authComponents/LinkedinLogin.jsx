import { useLinkedIn } from "react-linkedin-login-oauth2";
// You can use provided image shipped by this package or using your own
import linkedin from "react-linkedin-login-oauth2/assets/linkedin.png";
import API_CONFIG from "../../utils/apiConstant";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function LinkedinLogin() {
  const navigate = useNavigate();

  const handleLogin = () => {
    console.log("handleLogin called");
    window.location.href = "http://localhost:5000/api/auth/linkedin/login";
  };

  return (
    <img
      onClick={handleLogin}
      src={linkedin}
      alt="Sign in with Linked In"
      style={{ maxWidth: "180px", cursor: "pointer" }}
    />
  );
}
