/* eslint-disable react/prop-types */
import { useState, useEffect } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import API_CONFIG from "../../utils/apiConstant";
import useLists from "../../hooks/useList";
import useCreditDeduction from "../../hooks/useCreditDeduction";
import { MdEmail, MdOutlineDescription } from "react-icons/md";
import { FaPhoneAlt, FaList, FaBriefcase, FaCalendar } from "react-icons/fa";
import { ClipLoader } from "react-spinners";
import { Link } from "react-router-dom";
import { getCompanyLogo } from "../../utils/logoHelper";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function LeadProfileProspect({ item }) {
  const { deductCredit } = useCreditDeduction();

  // State for loading a new item
  const [loadingItem, setLoadingItem] = useState(true);

  // State for Email
  const [showEmail, setShowEmail] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);

  // State for Phone
  const [showPhone, setShowPhone] = useState(false);
  const [loadingPhone, setLoadingPhone] = useState(false);

  // State for Organization Description
  const [showFullDescription, setShowFullDescription] = useState(false);

  const [isDropdownOpen, setDropdownOpen] = useState(false);
  const [selectedList, setSelectedList] = useState(null);
  const [saving, setSaving] = useState(false);

  const { lists, isLoading: listsLoading, error: listsError, refetch } = useLists();

  useEffect(() => {
    setLoadingItem(true);
    setShowEmail(false); // Reset email visibility
    setShowPhone(false); // Reset phone visibility
    setSelectedList(null); // reset list selection on item change

    setTimeout(() => {
      setLoadingItem(false);
    }, 1000); // Adjust delay as necessary
  }, [item]);

  const handleListChange = (e) => {
    setSelectedList(e.target.value);
  };

  const handleAddToList = async () => {
    if (!selectedList) {
      toast.error("Please select a list first.");
      return;
    }

    const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
    if (!token) {
      toast.error("Please log in to save contacts.");
      return;
    }

    if (!item?._id && !item?._source?._id && !item?._source?.person_email) {
      toast.error("Cannot save this item: missing identifiers.");
      return;
    }

    const contactId = item._id || item._source?._id || item._source?.person_email;

    setSaving(true);
    try {
      await axios.post(
        `${BASE_URL}/api/saved/add`,
        { savedItems: [contactId], listNames: [selectedList] },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      toast.success("Contact added to list successfully.");
      setDropdownOpen(false);
      setSelectedList(null);
      refetch();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to add contact to list");
    } finally {
      setSaving(false);
    }
  };

  // Handler to Show Email
  const handleShowEmail = async () => {
    setLoadingEmail(true);
    try {
      // Deduct both email credit and export credit in parallel
      await Promise.all([
        deductCredit({ type: "email", quantity: 1 }),
        deductCredit({ type: "export", quantity: 1 }),
      ]);
      setShowEmail(true);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to deduct credits");
    } finally {
      setLoadingEmail(false);
    }
  };

  // Handler to Show Phone
  const handleShowPhone = async () => {
    setLoadingPhone(true);
    try {
      // Deduct both phone credit and export credit in parallel
      await Promise.all([
        deductCredit({ type: "phone", quantity: 1 }),
        deductCredit({ type: "export", quantity: 1 }),
      ]);
      setShowPhone(true);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to deduct credits");
    } finally {
      setLoadingPhone(false);
    }
  };

  // Handler to Toggle Organization Description
  const toggleDescription = () => {
    setShowFullDescription((prevState) => !prevState);
  };

  // Function to Truncate Text
  const truncateText = (text, maxLength) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  };

  const DESCRIPTION_MAX_LENGTH = 195;

  /*const initials = item?._source.organization_name
                .slice(0, 2)
                .toUpperCase();*/

  const initials = item?._source.organization_name
    ? item._source.organization_name.slice(0, 2).toUpperCase()
    : "NA";

  return (
    <div className="user-profile flex-1 overflow-y-auto px-4 pt-4 pb-[80px]">
      {/* Loader for fetching new item */}
      {loadingItem ? (
        <div className="flex justify-center items-center h-full">
          <ClipLoader color="#0570B9" size={50} />
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3 mb-2">
            <div className="relative w-10 h-10 flex-shrink-0">
              <img
                src={`https://ui-avatars.com/api/?name=${encodeURIComponent(item?._source?.person_name || "N/A")}&background=random`}
                alt="Avatar"
                className="w-full h-full rounded-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.nextElementSibling.style.display = 'flex';
                }}
              />
              <div className="hidden items-center justify-center w-full h-full bg-blue-100 text-blue-600 rounded-full font-bold text-sm">
                {(item?._source?.person_name || "N").charAt(0).toUpperCase()}
              </div>
            </div>
            <div className="user-name text-xl font-semibold">
              {item?._source?.person_name || "N/A"}
            </div>
          </div>

          {/* User Title */}
          <div className="user-title text-sm text-gray-700 mb-2">
            {item?._source?.person_title || "N/A"}
          </div>

          {/* Location */}
          <div className="user-title text-sm text-gray-500 mb-4">
            United States
          </div>

          {/* Save and Show Email Button */}
          <button className="py-1.5 px-2 mb-5 w-full bg-blue-500 text-white text-sm rounded-sm">
            Save and show email
          </button>

          {/* Email Section */}
          <div className="flex items-center ml-3 mb-2">
            <MdEmail className="text-gray-400" size={19} />
            <div className="ml-3">
              {!showEmail && !loadingEmail && (
                <span
                  className="text-sm text-blue-500 cursor-pointer"
                  onClick={handleShowEmail}
                >
                  Show Email
                </span>
              )}
              {loadingEmail && <ClipLoader color="#0570B9" size={20} />}
              {showEmail && (
                <span className="text-sm text-blue-500">
                  {item?._source?.person_email || "Not Found"}
                </span>
              )}
            </div>
          </div>

          {/* Phone Section */}
          <div className="flex items-center ml-3 mb-2">
            <FaPhoneAlt className="text-gray-400" />
            <div className="ml-3">
              {!showPhone && !loadingPhone && (
                <span
                  className="text-sm text-blue-500 cursor-pointer"
                  onClick={handleShowPhone}
                >
                  Show Phone
                </span>
              )}
              {loadingPhone && <ClipLoader color="#0570B9" size={20} />}
              {showPhone && (
                <span className="text-sm text-blue-500">
                  {item?._source?.person_phone || "Not Found"}
                </span>
              )}
            </div>
          </div>

          {/* Add to List Section */}
          <div className="ml-3 mb-3 w-full">
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="flex items-center gap-2 text-sm text-blue-500 hover:text-blue-700"
            >
              <FaList className="text-gray-500" />
              {isDropdownOpen ? "Close list menu" : "Add to list"}
            </button>

            {isDropdownOpen && (
              <div className="mt-2 space-y-2 p-3 border border-gray-200 bg-gray-50 rounded">
                {listsLoading && <div className="text-sm text-gray-500">Loading lists...</div>}
                {listsError && <div className="text-sm text-red-500">Failed to load lists.</div>}
                {!listsLoading && !listsError && lists.length === 0 && (
                  <div className="text-sm text-gray-600">No lists found. Create one first.</div>
                )}

                {!listsLoading && !listsError && lists.length > 0 && (
                  <select
                    value={selectedList || ""}
                    onChange={handleListChange}
                    className="w-full px-2 py-1 border border-gray-300 rounded"
                  >
                    <option value="" disabled>
                      Select a list
                    </option>
                    {lists.map((list) => (
                      <option key={list._id} value={list.name}>
                        {list.name}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={handleAddToList}
                  disabled={saving || !selectedList}
                  className="w-full px-2 py-1 bg-blue-500 text-white rounded disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save to list"}
                </button>
              </div>
            )}
          </div>
          <hr className="mt-5" />

          {/* Companies Section */}
          <div className="font-semibold text-sm my-3">Companies</div>
          <div className="flex items-center mb-5">
            <div className="relative w-9 h-9 flex-shrink-0">
              {(item?._source?.organization_website_url || item?._source?.organization_domain || item?.organizationDomain) && (
                <img
                  src={getCompanyLogo(item?._source?.organization_website_url || item?._source?.organization_domain || item?.organizationDomain)}
                  alt={item?.company || item?._source?.organization_name || "Company logo"}
                  className="w-full h-full rounded-full object-contain border border-gray-100 bg-white"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    if (e.currentTarget.nextElementSibling) {
                      e.currentTarget.nextElementSibling.style.display = 'flex';
                    }
                  }}
                />
              )}
              <div
                className={`${getCompanyLogo(item?._source?.organization_website_url || item?._source?.organization_domain || item?.organizationDomain) ? 'hidden' : 'flex'} rounded-full w-full h-full bg-blue-600 font-semibold text-white items-center justify-center text-center`}
              >
                {initials}
              </div>
            </div>
            <div className="ml-3">
              <div className="font-semibold hover:text-blue-500 cursor-pointer">
                {item?._source?.organization_name || "N/A"}
              </div>
              <Link
                to={item?._source?.organization_website_url || "#"}
                className="text-blue-500 hover:underline"
              >
                {item?._source?.organization_website_url || "N/A"}
              </Link>
            </div>
          </div>

          {/* Additional Information Sections */}
          <div className="flex items-center ml-3 mb-2">
            <div className="w-4"><FaBriefcase className="text-gray-400" /></div>
            <div className="ml-3 text-sm">
              {item?._source?.person_title || "N/A"}
            </div>
          </div>
          <div className="flex items-center ml-3 mb-2">
            <div className="w-4"><FaCalendar className="text-gray-400" /></div>
            <div className="ml-3 text-sm">
              {item?._source?.organization_founded_year || "N/A"}
            </div>
          </div>

          {/* Organization Description Section */}
          <div className="flex ml-3 mb-2">
            <div className="w-4"><MdOutlineDescription className="text-gray-400 mt-1 ml-[-2px]" size={19} /></div>
            <div className="ml-3 text-sm">
              {item?._source?.organization_short_description ? (
                <>
                  {showFullDescription
                    ? item?._source?.organization_short_description
                    : truncateText(item?._source?.organization_short_description, DESCRIPTION_MAX_LENGTH)}
                  {item?._source?.organization_short_description?.length >
                    DESCRIPTION_MAX_LENGTH && (
                      <div className="text-blue-500 cursor-pointer" onClick={toggleDescription}>
                        {showFullDescription ? "Show less" : "Show more"}
                      </div>
                    )}
                </>
              ) : (
                "N/A"
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
