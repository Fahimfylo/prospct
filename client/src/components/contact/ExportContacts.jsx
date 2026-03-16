import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { X, ChevronDown } from "lucide-react";
import { toast } from "react-toastify";
import useStore from "../../store/store";
import { exportToCSV } from "../../utils/export";

const ExportContacts = () => {
  const location = useLocation();
  const isCompanyPage = location.pathname.startsWith("/companies");

  const { isExportVisible, setExportVisible, checkedItems, visibleColumns } =
    useStore();

  const sectionRef = useRef(null);
  const contentRef = useRef(null);

  const [shouldRender, setShouldRender] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [fileFormat, setFileFormat] = useState("CSV");
  const [propertyOption, setPropertyOption] = useState("columns");

  useEffect(() => {
    let timeoutId;

    if (isExportVisible) {
      setShouldRender(true);
      timeoutId = setTimeout(() => {
        setIsAnimating(true);
      }, 100);
    } else {
      setIsAnimating(false);
      timeoutId = setTimeout(() => {
        setShouldRender(false);
      }, 300);
    }

    return () => clearTimeout(timeoutId);
  }, [isExportVisible]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (contentRef.current && !contentRef.current.contains(event.target)) {
        setExportVisible(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [setExportVisible]);

  const toggleDropdown = () => {
    setIsDropdownVisible((prev) => !prev);
  };

  const handleExport = () => {
    if (!checkedItems || checkedItems.length === 0) {
      toast.info("Select at least one contact before exporting.");
      return;
    }

    const sample = checkedItems[0] || {};

    const resolveKey = (col) => {
      const mapping = {
        Name: ["name", "company"],
        "Job Title": ["title"],
        Company: ["company"],
        Email: ["email"],
        Phone: ["phone"],
        Location: ["location"],
        Employees: ["employees"],
        Industry: ["industry"],
        Keywords: ["keywords"],
        Domain: ["organizationWebsite", "organization_website_url"],
        Headquarters: ["location"],
        "Created at": ["createdAt"],
        Source: ["source"],
      };

      const candidates = mapping[col] || [col.toLowerCase().replace(/\s+/g, "")];
      return candidates.find((k) => sample[k] !== undefined);
    };

    const defaultColumns = isCompanyPage
      ? [
          "Name",
          "Domain",
          "Industry",
          "Employees",
          "Headquarters",
          "Created at",
          "Source",
        ]
      : visibleColumns || [];

    const fieldsToUse =
      propertyOption === "all"
        ? []
        : defaultColumns
            .map((col) => resolveKey(col))
            .filter(Boolean);

    const filename = `contacts_export_${new Date()
      .toISOString()
      .slice(0, 10)}.${fileFormat.toLowerCase()}`;

    exportToCSV(checkedItems, filename, fieldsToUse);
    setExportVisible(false);
  };

  if (!shouldRender) return null;

  return (
    <section
      ref={sectionRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-45"
    >
      <div
        ref={contentRef}
        className={`relative w-full max-w-lg bg-white rounded-lg shadow-lg transition-transform duration-300 transform ${
          isAnimating ? "scale-100" : "scale-0"
        }`}
      >
        {/* Header */}
        <div className="flex justify-between items-center p-4 bg-blue-600 text-white rounded-t-lg">
          <span className="font-semibold text-lg">
            {isCompanyPage ? "Export Companies" : "Export Contacts"}
          </span>
          <X
            onClick={() => setExportVisible(false)}
            className="cursor-pointer"
          />
        </div>

        <div className="p-6">
          {/* File Format */}
          <div className="mb-4">
            <label className="font-semibold text-gray-700">File format</label>

            <div className="relative mt-2">
              <div
                className="flex justify-between items-center px-4 py-2 border rounded cursor-pointer"
                onClick={toggleDropdown}
              >
                <span>{fileFormat}</span>
                <ChevronDown size={16} className="text-gray-600" />
              </div>

              {isDropdownVisible && (
                <div className="absolute w-full mt-2 bg-white border rounded shadow-lg z-10">
                  <ul className="p-2">
                    <li
                      className="p-2 hover:bg-gray-100 cursor-pointer"
                      onClick={() => {
                        setFileFormat("CSV");
                        setIsDropdownVisible(false);
                      }}
                    >
                      CSV
                    </li>

                    <li
                      className="p-2 hover:bg-gray-100 cursor-pointer"
                      onClick={() => {
                        setFileFormat("XLSX");
                        setIsDropdownVisible(false);
                      }}
                    >
                      XLSX
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Properties */}
          <div className="mb-4">
            <label className="font-semibold text-gray-700">Properties</label>

            <div className="mt-2">
              <label className="block text-gray-600">
                <input
                  type="radio"
                  name="properties"
                  className="mr-2"
                  value="columns"
                  checked={propertyOption === "columns"}
                  onChange={() => setPropertyOption("columns")}
                />
                Include only properties in columns
              </label>

              <label className="block mt-2 text-gray-600">
                <input
                  type="radio"
                  name="properties"
                  className="mr-2"
                  value="all"
                  checked={propertyOption === "all"}
                  onChange={() => setPropertyOption("all")}
                />
                Include all properties
              </label>

              <label className="block mt-2 text-gray-600">
                <input
                  type="radio"
                  name="properties"
                  className="mr-2"
                  value="custom"
                  checked={propertyOption === "custom"}
                  onChange={() => setPropertyOption("custom")}
                />
                Custom configuration
              </label>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex justify-end space-x-4">
            <button
              type="button"
              className="px-6 py-2 text-white bg-blue-600 rounded hover:bg-blue-700"
              onClick={handleExport}
            >
              Confirm
            </button>

            <button
              type="button"
              className="px-6 py-2 text-gray-700 border rounded hover:bg-gray-100"
              onClick={() => setExportVisible(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ExportContacts;
