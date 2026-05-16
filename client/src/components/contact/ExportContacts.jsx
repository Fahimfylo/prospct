import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { X, ChevronDown, GripVertical, Search } from "lucide-react";
import { toast } from "react-toastify";
import useStore from "../../store/store";
import { exportToCSV } from "../../utils/export";
import { notifyExport } from "../../utils/notificationHelper";
import useCreditDeduction from "../../hooks/useCreditDeduction";

const ExportContacts = () => {
  const location = useLocation();
  const isCompanyPage = location.pathname.startsWith("/companies");

  const { isExportVisible, setExportVisible, checkedItems, visibleColumns, companyCounts, setCompanyCounts } =
    useStore();

  const sectionRef = useRef(null);
  const contentRef = useRef(null);

  const { deductCredit } = useCreditDeduction();

  // Strict column order matching backend EXPORT_ORDER
  const exportFields = isCompanyPage
    ? [
        "Company Name",
        "Employees",
        "Industry",
        "Website",
        "Company Linkedin Url",
        "Facebook Url",
        "Twitter Url",
        "Company Street",
        "Company City",
        "Company State",
        "Company Country",
        "Company Address",
        "Keywords",
        "Company Phone",
        "Annual Revenue",
      ]
    : [
        "First Name",
        "Last Name",
        "Title",
        "Company Name",
        "Email",
        "Email Status",
        "Mobile Phone",
        "City",
        "State",
        "Country",
        "Person Linkedin Url",
        "Website",
        "Company Linkedin Url",
        "Facebook Url",
        "Twitter Url",
        "Company Address",
        "Company City",
        "Company State",
        "Company Country",
        "Company Phone",
        "Employees",
        "Industry",
        "Keywords",
        "Annual Revenue",
      ];

  const [shouldRender, setShouldRender] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [fileFormat, setFileFormat] = useState("CSV");
  const [propertyOption, setPropertyOption] = useState("columns");
  const [showColumnSelector, setShowColumnSelector] = useState(false);
  const [exportColumns, setExportColumns] = useState(exportFields);
  const [columnSearch, setColumnSearch] = useState("");
  const [customFilename, setCustomFilename] = useState("");

  useEffect(() => {
    let timeoutId;

    if (isExportVisible) {
      // Check if at least one contact/company is selected
      if (!checkedItems || checkedItems.length === 0) {
        toast.info(`Select at least one ${isCompanyPage ? "company" : "contact"} before exporting.`);
        setExportVisible(false);
        return;
      }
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
  }, [isExportVisible, checkedItems, isCompanyPage, setExportVisible]);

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

  const handleExport = async () => {
    if (!checkedItems || checkedItems.length === 0) {
      toast.info("Select at least one contact before exporting.");
      return;
    }

    const sample = checkedItems[0] || {};
    const source = sample._source || sample;

    const resolveKey = (col) => {
      if (isCompanyPage && col === "Company Address") return "companyAddress";
      const mapping = {
        // STANDARDIZED FIELDS (matching backend EXPORT_ORDER)
        "First Name": ["firstName", "first_name"],
        "Last Name": ["lastName", "last_name"],
        "Title": ["title", "job_title", "person_title"],
        "Company Name": ["company", "company_name", "organization_name"],
        "Email": ["email", "person_email"],
        "Email Status": ["emailStatus", "email_status", "person_email_status"],
        "Mobile Phone": ["mobilePhone", "mobile_phone", "phone", "person_phone", "sanitized_phone"],
        "City": ["city", "person_location_city"],
        "State": ["state", "person_location_state"],
        "Country": ["country", "person_location_country"],
        "Person Linkedin Url": ["linkedinUrl", "linkedin_url", "person_linkedin_url", "person_linkedin"],
        "Website": ["website", "organization_website_url", "domain"],
        "Company Linkedin Url": ["companyLinkedin", "company_linkedin", "organization_linkedin_url"],
        "Facebook Url": ["organization_facebook_url", "facebook", "person_facebook"],
        "Twitter Url": ["organization_twitter_url", "twitter", "person_twitter"],
        "Company Address": ["organization_hq_location_city", "companyAddress", "company_address", "organization_address", "location", "headquarters"],
        "Company City": ["organization_hq_location_city", "companyCity", "company_city", "organization_city"],
        "Company State": ["organization_hq_location_state", "companyState", "company_state", "organization_state"],
        "Company Country": ["organization_hq_location_country", "companyCountry", "company_country", "organization_country"],
        "Company Phone": ["companyPhone", "company_phone", "organization_phone"],
        "Employees": ["employees", "employee_count", "organization_num_current_employees"],
        "Industry": ["industry", "industries", "organization_industries"],
        "Keywords": ["keywords", "keywords_str", "organization_relevant_keywords_str"],
        "Annual Revenue": ["revenue", "annual_revenue", "organization_revenue"],
        
        // COMPANY PAGE FIELDS
        "Company Street": ["organization_hq_location_address", "company_address"],
        "Company Postal Code": ["organization_hq_location_postal_code", "company_zip", "company_postal_code"],
      };

      const candidates = mapping[col] || [col.toLowerCase().replace(/\s+/g, "")];
      return candidates.find((k) => source[k] !== undefined);
    };

    const defaultColumns = isCompanyPage
      ? exportFields
      : visibleColumns || [];

    const columnsToUse =
      propertyOption === "all"
        ? isCompanyPage ? exportFields : []
        : propertyOption === "custom"
          ? exportColumns
          : defaultColumns;

    const fieldsToUse = columnsToUse
      .map((col) => resolveKey(col))
      .filter(Boolean);

    // Build reverse mapping so column headers use friendly names
    const fieldLabels = {};
    columnsToUse.forEach((col) => {
      const key = resolveKey(col);
      if (key) fieldLabels[key] = col;
    });

    const filename = customFilename.trim()
      ? `${customFilename.trim()}.${fileFormat.toLowerCase()}`
      : `contacts_export_${new Date()
          .toISOString()
          .slice(0, 10)}.${fileFormat.toLowerCase()}`;

    // Deduct export credit only (email/phone already revealed for saved contacts)
    const quantity = checkedItems.length;
    await deductCredit({ type: "export", quantity: quantity });

    exportToCSV(checkedItems, filename, fieldsToUse, isCompanyPage, fieldLabels);
    notifyExport(checkedItems.length, fileFormat);

    // Update company counts saved count after export on company page
    if (isCompanyPage && companyCounts) {
      const exportedCount = checkedItems.length;
      setCompanyCounts({
        total: companyCounts.total,
        saved: companyCounts.saved + exportedCount,
        new: Math.max(0, companyCounts.new - exportedCount),
      });
    }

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
        className={`relative w-full max-w-lg bg-white rounded-lg shadow-lg transition-transform duration-300 transform min-h-[500px] ${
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
          {/* File Name */}
          <div className="mb-4">
            <label className="font-semibold text-gray-700">File name</label>
            <input
              type="text"
              value={customFilename}
              onChange={(e) => setCustomFilename(e.target.value)}
              placeholder="Leave empty for default name"
              className="w-full mt-2 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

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

              <div className="flex justify-between items-center">
                <label className="flex items-center text-gray-600 cursor-pointer">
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
                <button
                  type="button"
                  className="text-blue-600 text-sm hover:underline font-medium"
                  onClick={() => {
                    setPropertyOption("custom");
                    setShowColumnSelector(true);
                  }}
                >
                  Edit
                </button>
              </div>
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

        {/* Column Selector Modal */}
        {showColumnSelector && (
          <div className="absolute inset-0 z-[60] bg-white flex flex-col animate-in slide-in-from-bottom-4 duration-200">
            <div className="bg-blue-600 px-6 py-4 flex justify-between items-center text-white">
              <h2 className="text-lg font-medium">Exported columns</h2>
              <button
                onClick={() => setShowColumnSelector(false)}
                className="hover:bg-white/10 p-1 rounded"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 flex flex-col h-full overflow-hidden">
              <div className="relative mb-4">
                <Search
                  className="absolute left-3 top-2.5 text-gray-400"
                  size={16}
                />
                <input
                  type="text"
                  placeholder="Search properties..."
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all outline-none"
                  onChange={(e) => setColumnSearch(e.target.value)}
                />
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
                {exportFields
                  .filter((f) =>
                    f.toLowerCase().includes(columnSearch.toLowerCase()),
                  )
                  .map((field) => (
                    <div
                      key={field}
                      className="flex items-center justify-between py-3 px-2 border-b border-gray-50 hover:bg-gray-50 transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <GripVertical
                          size={16}
                          className="text-gray-300 group-hover:text-gray-400 cursor-grab"
                        />
                        <span className="text-sm text-gray-700">{field}</span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={exportColumns.includes(field)}
                          onChange={() =>
                            setExportColumns((prev) =>
                              prev.includes(field)
                                ? prev.filter((f) => f !== field)
                                : [...prev, field],
                            )
                          }
                        />
                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                      </label>
                    </div>
                  ))}
              </div>

              <div className="flex justify-between items-center pt-4 mt-2 border-t">
                <button
                  type="button"
                  onClick={() => setExportColumns(exportFields)}
                  className="text-gray-500 text-sm font-medium hover:text-gray-700"
                >
                  Reset to default
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowColumnSelector(false)}
                    className="px-5 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 shadow-sm transition-all"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default ExportContacts;
