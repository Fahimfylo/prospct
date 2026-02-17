import React, { useState, useEffect } from "react";
import { MdEmail, MdOutlineDescription } from "react-icons/md";
import { FaPhoneAlt, FaList, FaBriefcase, FaCalendar } from "react-icons/fa";
import { ClipLoader } from "react-spinners";
import { Link } from "react-router-dom";

export default function LeadProfileProspect({ item }) {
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

  useEffect(() => {
    // Simulate fetching new item
    setLoadingItem(true);
    setShowEmail(false); // Reset email visibility
    setShowPhone(false); // Reset phone visibility

    // Simulating the fetch process delay
    setTimeout(() => {
      setLoadingItem(false); // Stop loading when the item is loaded
    }, 1000); // Adjust delay as necessary
  }, [item]);

  // Handler to Show Email
  const handleShowEmail = () => {
    setLoadingEmail(true);
    setTimeout(() => {
      setShowEmail(true);
      setLoadingEmail(false);
    }, 1000);
  };

  // Handler to Show Phone
  const handleShowPhone = () => {
    setLoadingPhone(true);
    setTimeout(() => {
      setShowPhone(true);
      setLoadingPhone(false);
    }, 1000);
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

  const initials = item?._source.organization_name
                .slice(0, 2)
                .toUpperCase();

  return (
    <div className="user-profile flex-1 overflow-y-auto px-4 pt-4 pb-[80px]">
      {/* Loader for fetching new item */}
      {loadingItem ? (
        <div className="flex justify-center items-center h-full">
          <ClipLoader color="#0570B9" size={50} />
        </div>
      ) : (
        <>
          {/* User Name */}
          <div className="user-name text-xl font-semibold mb-2">
            {item?._source.person_name}
          </div>

          {/* User Title */}
          <div className="user-title text-sm text-gray-700 mb-2">
            {item?._source.person_title ? item._source.person_title : "N/A"}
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
                  {item?._source.person_email ? item._source.person_email : "Not Found"}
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
                  {item?._source.person_phone ? item._source.person_phone : "Not Found"}
                </span>
              )}
            </div>
          </div>

          {/* Add to List Section */}
          <div className="flex items-center ml-3 mb-2">
            <FaList className="text-gray-400" />
            <div className="ml-3 text-sm text-blue-500 cursor-pointer">Add to list</div>
          </div>
          <hr className="mt-5" />

          {/* Companies Section */}
          <div className="font-semibold text-sm my-3">Companies</div>
          <div className="flex items-center mb-5">
            <div className="rounded-full w-9 h-9 bg-blue-600 flex font-semibold text-white items-center justify-center text-center">
              {initials}
            </div>
            <div className="ml-3">
              <div className="font-semibold hover:text-blue-500 cursor-pointer">
                {item?._source.organization_name ? item._source.organization_name : "N/A"}
              </div>
              <Link
                to={
                  item?._source.organization_website_url
                    ? item._source.organization_website_url
                    : "#"
                }
                className="text-blue-500 hover:underline"
              >
                {item?._source.organization_website_url ? item._source.organization_website_url : "N/A"}
              </Link>
            </div>
          </div>

          {/* Additional Information Sections */}
          <div className="flex items-center ml-3 mb-2">
          <div className="w-4"><FaBriefcase className="text-gray-400" /></div>
            <div className="ml-3 text-sm">
              {item?._source.person_title ? item._source.person_title : "N/A"}
            </div>
          </div>
          <div className="flex items-center ml-3 mb-2">
          <div className="w-4"><FaCalendar className="text-gray-400" /></div>
            <div className="ml-3 text-sm">
              {item?._source.organization_founded_year
                ? item._source.organization_founded_year
                : "N/A"}
            </div>
          </div>

          {/* Organization Description Section */}
          <div className="flex ml-3 mb-2">
            <div className="w-4"><MdOutlineDescription className="text-gray-400 mt-1 ml-[-2px]" size={19} /></div>
            <div className="ml-3 text-sm">
              {item?._source.organization_short_description ? (
                <>
                  {showFullDescription
                    ? item._source.organization_short_description
                    : truncateText(item._source.organization_short_description, DESCRIPTION_MAX_LENGTH)}
                  {item._source.organization_short_description.length >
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
