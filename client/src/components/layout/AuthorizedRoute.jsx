import { useLocation, Navigate, Outlet } from "react-router-dom";
import useStore from "../../store/store";

const AuthorizedRoute = () => {
  const location = useLocation();
  const { isLoggedIn, isAdminLoggedIn } = useStore();
  return (!isLoggedIn || !isAdminLoggedIn) ? (
    <Outlet />
  ) : (
    <Navigate to="/" state={{ from: location }} replace />
  );
};

export default AuthorizedRoute;
