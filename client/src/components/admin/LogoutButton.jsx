import Cookies from "js-cookie";
import { useNavigate } from "react-router-dom"; // or your router's navigate function
import useStore from "../../store/store"; // Adjust this to your global state/store path

const LogoutButton = () => {
    const navigate = useNavigate();
    const { setIsLoggedIn, setUser } = useStore();

    const handleLogout = () => {
        // Remove the token from cookies
        Cookies.remove("adminAccessToken");
        // Update state to indicate the user is logged out
        setIsLoggedIn(false);
        setUser(null);

        // Redirect to login page
        navigate("/admin-login"); // Adjust this route as needed
    };

    return (
        <button
            onClick={handleLogout}
            className="sm:inline-flex text-white bg-gradient-to-br from-sky-500 to-blue-800 font-medium rounded-md text-sm px-6 py-2 h-9 w-full text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform z-20"
        >
            Logout
        </button>
    );
};

export default LogoutButton;
