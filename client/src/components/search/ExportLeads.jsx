import { useEffect, useState, useRef } from "react";
import {
  ListPlus,
  SendHorizontal,
  UserPlus,
  Download,
  ChevronDown,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import useStore from "../../store/store";
import { Link } from "react-router-dom";
import { saveList } from "../../api/mutation";

export default function ExportLeads() {
  const [isAnimatedVisible, setIsAnimatedVisible] = useState(false);
  const containerRef = useRef(null);
  const { isExportLeadsVisible, setExportLeadsVisible, filters } = useStore();

  useEffect(() => {
    if (isExportLeadsVisible) {
      const timer = setTimeout(() => {
        setIsAnimatedVisible(true);
      }, 100); // Slight delay for smooth transition

      return () => clearTimeout(timer);
    } else {
      setIsAnimatedVisible(false);
    }
  }, [isExportLeadsVisible]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setExportLeadsVisible(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [setExportLeadsVisible]);

  const [openDropdown, setOpenDropdown] = useState("export");

  const toggleDropdown = (dropdownId) => {
    setOpenDropdown(openDropdown === dropdownId ? null : dropdownId);
  };

  const handleVisiblity = () => {
    setExportLeadsVisible(false);
  };

  const [exportOption, setExportOption] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
  };

  const handleSaveContacts = async () => {
    const trimmedListName = createList.trim();
    if (!trimmedListName) {
      setExportLeadsVisible(false);
      return;
    }

    try {
      await saveList(trimmedListName);
      toast.success(`List "${trimmedListName}" created`);
    } catch (error) {
      const errMsg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to create list";
      toast.error(errMsg);
    } finally {
      setExportLeadsVisible(false);
    }
  };

  const [createList, setCreateList] = useState("");
  const [showDiv, setShowDiv] = useState(false);

  const handleInputChange = (e) => {
    const value = e.target.value;
    setCreateList(value);
    setShowDiv(value.length > 0); // Show the div when there is input
  };

  return (
    <section
      id="contacts-edit-column-section"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-300 ease-out ${
        isExportLeadsVisible && filters.viewType === "saved"
          ? "opacity-100"
          : "opacity-0 pointer-events-none"
      }`}
    >
      {/* Background Mask */}
      <div className="absolute inset-0 bg-black bg-opacity-50"></div>

      {/* Content Container with Scaling Effect */}
      <div
        ref={containerRef}
        className={`relative w-full max-w-2xl max-h-[470px] bg-white rounded-lg shadow-lg transform transition-transform duration-300 ease-out ${
          isAnimatedVisible ? "scale-100" : "scale-0"
        }`}
      >
        <div className="flex justify-between px-6 pt-4 pb-3 font-semibold">
          <span>Export Contacts</span>
          <span onClick={handleVisiblity} className="cursor-pointer">
            <X />
          </span>
        </div>
        <div className="py-3 px-6 text-[14px] overflow-y-auto h-[350px]">
          <div className="mb-2">
            <p>
              Make a selection below to get only verified emails, or to enrich
              your contacts with mobile and direct phone numbers. Or, click
              'Export' to get all emails, including unverified and catch-all.
            </p>
          </div>
          <div className="flex justify-between">
            <div className="flex border rounded-lg p-3 w-[49%]">
              <div>
                <input type="checkbox" />
              </div>
              <div className="">
                <div className="flex items-center ml-2">
                  <p>Verified email only</p>{" "}
                  <span className="flex items-center h-4 px-1 ml-2 text-xs bg-green-200 rounded-sm">
                    Recomended
                  </span>
                </div>
                <div className="mt-1 ml-2 text-xs">
                  Use up to 1 email credit only
                </div>
              </div>
            </div>
            <div className="flex border rounded-lg p-3 w-[49%]">
              <div>
                <input type="checkbox" />
              </div>
              <div className="">
                <div className="flex items-center ml-2">
                  <p>Included mobile and direct numbers</p>
                </div>
                <div className="mt-1 ml-2 text-xs">
                  Use up to 1 mobile credit only
                </div>
              </div>
            </div>
          </div>
          <div className="mb-4 text-gray-500">
            What are verified emails? <span></span>
          </div>
          <hr className="mb-4" />

          <div className="font-semibold text-gray-700">
            <div className="mb-2">Additional options</div>

            <div>
              <div
                className={`list flex justify-between p-3 hover:bg-gray-100 cursor-pointer ${
                  openDropdown === "list"
                    ? "border border-blue-500"
                    : "border-b"
                }`}
                onClick={() => toggleDropdown("list")}
              >
                <span className="flex">
                  <span>
                    <ListPlus size={20} />
                  </span>
                  <span className="ml-3">Add to list</span>
                </span>
                <ChevronDown
                  size={19}
                  style={{
                    transform:
                      openDropdown === "list"
                        ? "rotate(180deg)"
                        : "rotate(0deg)",
                    transition: "transform 0.3s",
                  }}
                />
              </div>
              {openDropdown === "list" && (
                <div className="list-dropdown py-3 px-3.5 font-normal">
                  <p>
                    Please note: Adding net-new contacts to a list{" "}
                    <b>costs 1 email credit</b> per verified email. Adding
                    previously saved contacts to a list does not cost credits.
                  </p>
                  <div className="relative flex items-center justify-between px-2 py-1 mt-1 border border-gray-300 rounded-sm create-list">
                    <input
                      type="text"
                      id="createList"
                      name="createList"
                      value={createList}
                      onChange={handleInputChange}
                      placeholder="Enter or createlist"
                      className="w-[80%] focus:outline-none"
                    />

                    <ChevronDown size={17} />
                  </div>

                  {showDiv && (
                    <div className="absolute top-[240px] py-1 px-2 z-50 bg-gray-100 w-[579px] cursor-pointer">
                      Hello
                    </div>
                  )}
                </div>
              )}

              <div
                className={`send flex justify-between p-3 hover:bg-gray-100 cursor-pointer ${
                  openDropdown === "send"
                    ? "border border-blue-500"
                    : "border-b"
                }`}
                onClick={() => toggleDropdown("send")}
              >
                <span className="flex">
                  <span>
                    <SendHorizontal size={19} />
                  </span>
                  <span className="ml-3">Add to sequence</span>
                </span>
                <ChevronDown
                  size={19}
                  style={{
                    transform:
                      openDropdown === "send"
                        ? "rotate(180deg)"
                        : "rotate(0deg)",
                    transition: "transform 0.3s",
                  }}
                />
              </div>
              {openDropdown === "send" && (
                <div className="send-dropdown py-3 px-3.5">
                  <p>Hello</p>
                </div>
              )}

              <div
                className={`assign flex justify-between p-3 hover:bg-gray-100 cursor-pointer ${
                  openDropdown === "assign"
                    ? "border border-blue-500"
                    : "border-b"
                }`}
                onClick={() => toggleDropdown("assign")}
              >
                <span className="flex">
                  <span>
                    <UserPlus size={19} />
                  </span>
                  <span className="ml-3">Assign owner</span>
                </span>
                <ChevronDown
                  size={19}
                  style={{
                    transform:
                      openDropdown === "assign"
                        ? "rotate(180deg)"
                        : "rotate(0deg)",
                    transition: "transform 0.3s",
                  }}
                />
              </div>
              {openDropdown === "assign" && (
                <div className="assign-dropdown py-3 px-3.5">
                  <p>Hello</p>
                </div>
              )}

              <div
                className={`export flex justify-between p-3 hover:bg-gray-100 cursor-pointer ${
                  openDropdown === "export"
                    ? "border border-blue-500"
                    : "border-b"
                }`}
                onClick={() => toggleDropdown("export")}
              >
                <span className="flex">
                  <span>
                    <Download size={19} />
                  </span>
                  <span className="ml-3">Export as CSV</span>
                </span>
                <ChevronDown
                  size={19}
                  style={{
                    transform:
                      openDropdown === "export"
                        ? "rotate(180deg)"
                        : "rotate(0deg)",
                    transition: "transform 0.3s",
                  }}
                />
              </div>
              {openDropdown === "export" && (
                <div className="export-dropdown py-3 px-3.5 font-normal">
                  <div className="flex items-center mb-4">
                    <input type="checkbox" />
                    <span className="ml-2">Export contacts as CSV</span>
                  </div>
                  <div className="mb-4">
                    <p>
                      Please note: Adding net-new contacts to a list costs 1
                      email credit per verified email. Adding previously saved
                      contacts to a list does not cost credits.
                    </p>
                  </div>
                  <div>
                    <form onSubmit={handleSubmit}>
                      <input
                        type="radio"
                        id="exportAll"
                        name="export_option"
                        value="all"
                        checked={exportOption === "all"}
                        onChange={(e) => setExportOption(e.target.value)}
                      />
                      <label htmlFor="exportAll" className="ml-2">
                        Export all emails
                      </label>
                      <br />

                      <input
                        type="radio"
                        id="exportVerified"
                        name="export_option"
                        value="verified"
                        checked={exportOption === "verified"}
                        onChange={(e) => setExportOption(e.target.value)}
                      />
                      <label htmlFor="exportVerified" className="ml-2">
                        Export verified emails only
                      </label>
                      <br />
                      <br />

                      <div className="p-2 mb-4 text-sm bg-blue-100 rounded-md">
                        <p>
                          Please note: Exporting existing records does not
                          automatically enrich emails and mobile numbers. To
                          enrich your existing records, visit the "Search" page,
                          select your records, and then click "Enrich."
                        </p>
                      </div>
                      <input
                        type="submit"
                        className="px-2 py-1 font-semibold bg-gray-200 rounded-md"
                        value="View export history"
                      />
                      <input
                        type="submit"
                        className="px-2 py-1 ml-2 font-semibold text-white bg-blue-500 rounded-md"
                        value="Edit export CSV settings"
                      />
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between px-6 pt-3 pb-4">
          <button className="px-5 py-1 mr-3 font-semibold text-gray-600 transition-colors delay-75 border border-gray-200 rounded bg-gray-50 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-300">
            Revert to old modal
          </button>

          <div>
            <button
              onClick={handleVisiblity}
              type="button"
              className="px-5 py-1 mr-3 font-semibold text-gray-600 transition-colors delay-75 border border-gray-200 rounded bg-gray-50 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-300"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveContacts}
              type="button"
              className="px-5 py-1 ml-2 mr-3 font-semibold text-white bg-blue-600 rounded hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              Save contacts
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
