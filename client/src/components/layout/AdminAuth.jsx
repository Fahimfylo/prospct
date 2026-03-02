import { useLocation, Navigate, Outlet } from "react-router-dom";

const AdminAuth = () => {
  const location = useLocation();
  const token = localStorage.getItem("adminAccessToken");
  return token ? (
    <Outlet />
  ) : (
    <Navigate to="/admin-login" state={{ from: location }} replace />
  );
};

export default AdminAuth;
