import { useState, useRef } from "react";
import ThemeSettings from "../admin/ThemeSettings";
import AdminHeader from "../admin/AdminHeader";
import Sidebar from "../admin/Sidebar";

const AdminLayout = ({ children }) => {
  const [showThemeSettings, setShowThemeSettings] = useState(false); // State for ThemeSettings visibility

  const [isExpanded, setIsExpanded] = useState(true);
  const mainDivRef = useRef(null);
  const sidebarDivRef = useRef(null);

  const toggleClasses = () => {
    setIsExpanded((prev) => !prev);
  };

  const toggleThemeSettings = () => {
    setShowThemeSettings(!showThemeSettings);
  };

  return (
    <div>
      <AdminHeader
        toggleThemeSettings={toggleThemeSettings}
        toggleClasses={toggleClasses}
      />
      <Sidebar isExpanded={isExpanded} sidebarDivRef={sidebarDivRef} />
      <section
        ref={mainDivRef}
        id="main-div"
        className={`h-full bg-slate-50 dark:bg-slate-900 transition-all duration-300 relative overflow-y-auto ${
          isExpanded ? "lg:ml-52" : "lg:ml-[74px]"
        }`}
      >
        <div className="min-h-screen p-4 md:p-6 lg:p-8">
          {children}
        </div>
      </section>
      {showThemeSettings && (
        <ThemeSettings toggleThemeSettings={toggleThemeSettings} />
      )}
    </div>
  );
};

export default AdminLayout;
