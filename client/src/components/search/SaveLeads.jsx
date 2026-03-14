import { useEffect, useState, useRef, useCallback } from "react";
import {
  ListPlus,
  SendHorizontal,
  UserPlus,
  Download,
  ChevronDown,
  X,
} from "lucide-react";
import useStore from "../../store/store";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveItemToDatabase, saveList } from "../../api/mutation";
import { deductCredits } from "../../api/mutation";
import { toast } from "react-toastify";
import DropdownList from "./DropdownList";
import useLists from "../../hooks/useList";
import logger from "../../utils/logger";
import API_CONFIG from "../../utils/apiConstant";

export default function SaveLeads() {
  const {
    isSaveLeadsVisible,
    setSaveLeadsVisible,
    checkedItems,
    clearCheckedItems,
    filters,
    incrementSavedCount,
    setLastListUpdate,
    addNotification,
  } = useStore();
  const { lists, refetch: refetchLists } = useLists();
  const queryClient = useQueryClient();
  const BASE_URL = API_CONFIG.API_ENDPOINT;

  const [isAnimatedVisible, setIsAnimatedVisible] = useState(false);
  const [isCheckedVerifiedEmail, setIsCheckedVarifiedEmail] = useState(false);
  const [includeMobileAndDirect, setIncludeMobileAndDirect] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef(null);
  const [selectedList, setSelectedList] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const inputRef = useRef(null);
  // const [lists, setLists] = useState([]);
  const [isExportChecked, setIsExportChecked] = useState(false);
  const exportAreaRef = useRef(null);

  const saveMutation = useMutation({
    mutationFn: saveItemToDatabase,
    onSuccess: () => {
      // Update counts immediately and refresh results so saved status updates
      incrementSavedCount(filteredCheckedItems.length);
      queryClient.invalidateQueries({ queryKey: ["data"] });
      queryClient.invalidateQueries({ queryKey: ["savedContacts"] });
      refetchLists();
      clearCheckedItems();
      setSaveLeadsVisible(false);
      setIsCheckedVarifiedEmail(false);
      setIncludeMobileAndDirect(false);
    },
    onError: (error) => {
      logger.error("SaveMutation failed", error, { items: getFilteredItemIds(), lists: selectedList });
    },
  });

  const deductCreditMutation = useMutation({
    mutationFn: deductCredits,
    onError: (error) => {
      logger.error("DeductCreditMutation failed", error, { items: getFilteredItemIds() });
    },
  });

  // filter checked items based on the verified email only checkbox
  const filteredCheckedItems = checkedItems.filter((item) => {
    const isEmailVerified = item._source.person_email_status_cd === "Verified";
    const hasMobileNumber = item._source.person_phone !== null;

    if (isCheckedVerifiedEmail && !isEmailVerified) {
      return false;
    }
    if (includeMobileAndDirect && !hasMobileNumber) {
      return false;
    }
    return true;
  });

  // get the id from the filtered checked items
  const getFilteredItemIds = () => filteredCheckedItems.map((item) => item._id);

  // calculate the number of credits to deduct
  const calculateCredits = () => {
    const emailCredits = isCheckedVerifiedEmail
      ? filteredCheckedItems.length
      : 0;
    const phoneCredits = includeMobileAndDirect
      ? filteredCheckedItems.length
      : 0;

    return { emailCredits, phoneCredits };
  };

  const handleSaveItems = async () => {
    let itemId = [];

    try {
      if (filteredCheckedItems.length === 0) {
        toast.error("No valid items selected for saving.");
        return;
      }

      const { emailCredits, phoneCredits } = calculateCredits();
      itemId = getFilteredItemIds();
      // Use credits from the user object directly
      try {
        if (emailCredits > 0) {
          await deductCreditMutation.mutateAsync({
            type: "email",
            quantity: emailCredits,
          });
        }

        // Deduct phone credits if needed
        if (phoneCredits > 0) {
          await deductCreditMutation.mutateAsync({
            type: "phone",
            quantity: phoneCredits,
          });
        } else if (emailCredits === 0 && phoneCredits === 0) {
          // If no filtering is selected, just deduct email credits (default case)
          await deductCreditMutation.mutateAsync({
            type: "email",
            quantity: filteredCheckedItems.length,
          });
        }

        if (isExportChecked) {
          try {
            await deductCreditMutation.mutateAsync({
              type: "export",
              quantity: filteredCheckedItems.length,
            });

            // Stream the CSV Securely from Backend
            const token = localStorage.getItem("accessToken");
            const response = await fetch(`${BASE_URL}/api/search/export`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`,
              },
              body: JSON.stringify({
                ids: itemId, // Pass the selected IDs
                exportOption: isCheckedVerifiedEmail ? "verified" : "all",
              }),
            });

            if (!response.ok) {
              if (response.status === 401) {
                throw new Error("Session expired or invalid token. Please login again.");
              }
              let serverMsg = response.statusText;
              try {
                const errBody = await response.json();
                serverMsg = errBody.message || errBody.error || serverMsg;
              } catch (_) {
                // Ignore non-JSON responses
              }
              throw new Error(`Export failed: ${serverMsg}`);
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `prospct_export_${new Date().getTime()}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
          } catch (error) {
            toast.error(error.message || "Failed to perform combined export.");
            logger.error("Export credit deduction or stream error:", error);
            return;
          }
        }
      } catch (error) {
        // Handle general credit deduction error gracefully
        const errMsg =
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "Credit deduction error";
        toast.error(errMsg);
        logger.error("Deduct credit failed inside handleSaveItems", error, {
          emailCredits,
          phoneCredits,
        });
        return; // Stop further processing
      }

      // Ensure any “typed but not selected” list name is included
      const listNamesToSave = [...selectedList];
      const typedListName = searchQuery.trim();

      if (typedListName && !listNamesToSave.includes(typedListName)) {
        listNamesToSave.push(typedListName);
        setSelectedList(listNamesToSave);
      }

      // Ensure all list names exist in the backend before saving items
      const existingListNames = lists.map((list) => list.name);
      const missingLists = listNamesToSave.filter(
        (name) => !existingListNames.includes(name)
      );

      if (missingLists.length > 0) {
        for (const listName of missingLists) {
          try {
            await saveList(listName);
          } catch (err) {
            // If it already exists, ignore. Otherwise surface the error.
            const isAlreadyExists =
              err?.response?.data?.message?.toLowerCase().includes("already exists");
            if (!isAlreadyExists) {
              throw err;
            }
          }
        }

        await refetchLists();
        setLastListUpdate(Date.now());
      }

      await saveMutation.mutateAsync({
        savedItems: itemId,
        listNames: listNamesToSave,
      });
      const successMessage = `Saved ${filteredCheckedItems.length} item${
        filteredCheckedItems.length !== 1 ? "s" : ""
      } successfully`;
      toast.success(successMessage);
      addNotification({
        title: "Leads saved",
        message: successMessage,
        type: "success",
      });
    } catch (error) {
      const errMsg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to save items";
      toast.error(errMsg);
      addNotification({
        title: "Save failed",
        message: errMsg,
        type: "error",
      });
      logger.error("Final catch block in handleSaveItems triggered", error, {
        itemId,
        selectedList,
      });
    }
  };

  useEffect(() => {
    if (isSaveLeadsVisible) {
      exportAreaRef.current?.scrollIntoView({ behavior: "smooth" });
      setOpenDropdown("export");

      const timer = setTimeout(() => {
        setIsAnimatedVisible(true);
      }, 100); // Slight delay for smooth transition

      return () => clearTimeout(timer);
    } else {
      setIsAnimatedVisible(false);
    }
  }, [isSaveLeadsVisible]);

  const handleCloseSaveLeads = useCallback(() => {
    setSaveLeadsVisible(false);
    setSelectedList([]);
    setIsDropdownOpen(false);
    setIsExportChecked(false);
  }, [setSaveLeadsVisible]);

  // handle outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        handleCloseSaveLeads();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [handleCloseSaveLeads]);

  const [openDropdown, setOpenDropdown] = useState("list");

  const toggleDropdown = (dropdownId) => {
    setOpenDropdown(openDropdown === dropdownId ? null : dropdownId);
  };

  const handleVisiblity = () => {
    setSaveLeadsVisible(false);
  };

  const handleSearch = (e) => {
    const query = e.target.value.toLowerCase();
    setSearchQuery(query);
    setIsDropdownOpen(query.length > 0);
  };

  const handleListSelect = async (listName) => {
    const trimmedName = listName?.trim();
    if (!trimmedName) return;

    // If the list doesn't exist yet, create it so it shows up in the dashboard later
    const existingList = lists.find((list) => list.name === trimmedName);
    if (!existingList) {
      try {
        await saveList(trimmedName);
        await refetchLists();
        setLastListUpdate(Date.now());
      } catch (error) {
        const isAlreadyExists =
          error?.response?.data?.message?.toLowerCase().includes("already exists");
        if (isAlreadyExists) {
          // If the list already exists (e.g., stale local state), refresh and continue.
          await refetchLists();
          setLastListUpdate(Date.now());
        } else {
          const errMsg =
            error.response?.data?.message || error.message || "Unable to create list";
          toast.error(errMsg);
          return;
        }
      }
    }

    setSelectedList((prev) =>
      prev.includes(trimmedName)
        ? prev.filter((item) => item !== trimmedName) // Remove if already selected
        : [...prev, trimmedName] // Add if not selected
    );
    setSearchQuery(""); // Clear input after selecting
    inputRef.current?.focus(); // Focus the input field
    setIsDropdownOpen(false); // Close the dropdown
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Backspace" && searchQuery.length === 0) {
        setSelectedList((prev) => prev.slice(0, -1));
      }
    };

    const inputElement = inputRef.current;
    if (inputElement) {
      inputElement.addEventListener("keydown", handleKeyDown);
      return () => {
        inputElement.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [searchQuery]);

  return (
    <section
      id="contacts-edit-column-section"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-300 ease-out ${
        isSaveLeadsVisible && filters.viewType !== "saved"
          ? "opacity-100"
          : "opacity-0 pointer-events-none"
      }`}
    >
      {/* Background Mask */}
      <div className="absolute inset-0 bg-black bg-opacity-50"></div>

      {/* Content Container with Scaling Effect */}
      <div
        ref={containerRef}
        className={`relative w-full max-w-2xl h-full sm:max-h-[470px] bg-white rounded-lg shadow-lg transform transition-transform duration-300 ease-out ${
          isAnimatedVisible ? "scale-100" : "scale-0"
        }`}
      >
        <div className="flex justify-between px-6 pt-4 pb-3 font-semibold">
          <span>Save Contacts</span>
          <span onClick={handleVisiblity} className="cursor-pointer">
            <X />
          </span>
        </div>
        <div className="py-3 px-6 text-[14px] overflow-y-auto h-[350px]">
          <div className="mb-2">
            <p>
              Make a selection below to get only verified emails, or to enrich
              your contacts with mobile and direct phone numbers. Or, click
              {" Save"} to get all emails, including unverified and catch-all.
            </p>
          </div>
          <div className="flex justify-between">
            <div className="flex border rounded-lg p-3 w-[49%]">
              <div>
                <input
                  type="checkbox"
                  onChange={() =>
                    setIsCheckedVarifiedEmail(!isCheckedVerifiedEmail)
                  }
                  checked={isCheckedVerifiedEmail}
                />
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
                <input
                  type="checkbox"
                  onChange={() =>
                    setIncludeMobileAndDirect(!includeMobileAndDirect)
                  }
                  checked={includeMobileAndDirect}
                />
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

                  {/* search list input dropdown */}
                  <div className="relative ">
                    <div className="flex flex-wrap w-full px-2 py-1 mt-1 border border-gray-300 rounded-sm create-list">
                      {selectedList.map((list) => (
                        <div
                          key={list}
                          className="inline-block px-2 py-1 mr-2 text-xs bg-gray-200 rounded-sm cursor-pointer"
                          onClick={() => handleListSelect(list)}
                        >
                          {list}
                        </div>
                      ))}
                      <input
                        ref={inputRef}
                        type="text"
                        id="createList"
                        name="createList"
                        onFocus={() => setIsDropdownOpen(true)}
                        value={searchQuery}
                        onChange={handleSearch}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleListSelect(searchQuery);
                          }
                        }}
                        placeholder={
                          selectedList.length > 0
                            ? ""
                            : "Choose a list or type to create a new list"
                        }
                        className="flex-grow w-auto focus:outline-none"
                        autoComplete="off"
                      />

                      {searchQuery.length > 0 ||
                        (selectedList.length > 0 && (
                          <X
                            size={16}
                            className="text-gray-400 cursor-pointer"
                            onClick={() => {
                              setSearchQuery("");
                              setSelectedList([]);
                              setIsDropdownOpen(false);
                            }}
                          />
                        ))}
                      <ChevronDown
                        size={16}
                        className={`text-gray-400 transition-transform duration-200 ${
                          isDropdownOpen ? "transform rotate-180" : ""
                        }`}
                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                      />
                    </div>

                    {isDropdownOpen && (
                      <DropdownList
                        items={lists}
                        selectedList={selectedList}
                        onSelect={handleListSelect}
                        searchQuery={searchQuery}
                      />
                    )}
                  </div>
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

              {/* Export Option  */}
              <div
                className={`export flex justify-between p-3 hover:bg-gray-100 cursor-pointer ${
                  openDropdown === "export"
                    ? "border border-blue-500"
                    : "border-b"
                }`}
                ref={exportAreaRef}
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
                <div className="export-dropdown py-3 px-3.5">
                  <p className="text-sm font-normal">
                    Exporting contacts allows you to use your Apollo data in
                    other tools in your workflow that support CSV imports. To
                    edit what default columns are exported in your CSV file,
                    click the button below.
                  </p>
                  <div className="flex items-center p-3 mt-5 bg-gray-100 rounded">
                    <input
                      type="checkbox"
                      checked={isExportChecked}
                      onChange={() => setIsExportChecked(!isExportChecked)}
                    />
                    <span className="ml-3 font-normal">
                      Export contacts to CSV
                    </span>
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
              onClick={handleSaveItems}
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
