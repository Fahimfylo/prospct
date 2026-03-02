import { useLocation, Navigate, Outlet } from "react-router-dom";

const RequiredAuth = () => {
  const location = useLocation();
  const token = localStorage.getItem("accessToken");
  return token ? (
    <Outlet />
  ) : (
    <Navigate to="/login" state={{ from: location }} replace />
  );
};

export default RequiredAuth;
