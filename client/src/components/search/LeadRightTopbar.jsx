import {
  Eye,
  PackagePlus,
  Save,
  Database,
  Forward,
  ChevronDown,
  ArrowDownNarrowWide,
} from "lucide-react";
import RelevanceDown from "./RelevanceDown";
import LayoutDown from "./LayoutDown";
import { ImSpinner9 } from "react-icons/im";

import { useEffect, useRef, useState } from "react";

import useStore from "../../store/store";

function LeadRightTopbar({ data, isLoading }) {
  const { filters, setFilters } = useStore();

  const [isLayoutVisible, setIsLayoutVisible] = useState(false);
  const [isLayoutActive, setIsLayoutActive] = useState(false);
  const [isRelevanceVisible, setIsRelevanceVisible] = useState(false);
  const [isRelevanceActive, setIsRelevanceActive] = useState(false);
  const viewType = filters.viewType;

  const layoutRef = useRef(null);
  const relevanceRef = useRef(null);
  const layoutToggleRef = useRef(null);
  const relevanceToggleRef = useRef(null);

  const handleViewChange = (value) => {
    setFilters("viewType", value);
    setFilters("currentPage", 1);
  };

  const handleLayoutClick = (event) => {
    event.stopPropagation();
    setIsLayoutVisible((prev) => !prev);
    setIsLayoutActive(!isLayoutActive);
  };

  const handleRelevanceClick = (event) => {
    event.stopPropagation();
    setIsRelevanceVisible((prev) => !prev);
    setIsRelevanceActive(!isRelevanceActive);
  };

  const handleClickOutside = (event) => {
    if (
      layoutRef.current &&
      !layoutRef.current.contains(event.target) &&
      !layoutToggleRef.current.contains(event.target)
    ) {
      setIsLayoutVisible(false);
      setIsLayoutActive(false);
    }

    if (
      relevanceRef.current &&
      !relevanceRef.current.contains(event.target) &&
      !relevanceToggleRef.current.contains(event.target)
    ) {
      setIsRelevanceVisible(false);
      setIsRelevanceActive(false);
    }
  };

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div>
      <div className="items-center justify-between block px-2 bg-white border-t lg:flex lead-head border-x">
        <div className="flex items-center mt-3 lg:mt-1 lead-click-advance">
          <span className="cursor-pointer">
            <div className="flex items-center justify-between px-2 lead-head">
              <div className="flex items-center space-x-3 text-sm text-gray-600">
                <div
                  className={`total-leads flex justify-center hover:text-blue-500 items-center px-1 pb-[3px] ${
                    viewType === "new" &&
                    "text-blue-500 border-b border-blue-500"
                  }`}
                  onClick={() => handleViewChange("new")}
                >
                  <PackagePlus size={18} className="mr-2" />
                  <div className="flex items-center justify-center">
                    New (
                    {isLoading ? (
                      <ImSpinner9 className="animate-spin" />
                    ) : (
                      data?.counts?.new
                    )}
                    )
                  </div>
                </div>

                <div
                  className={`total-leads font-normal flex hover:text-blue-500 items-center px-1 pb-[3px] ${
                    viewType === "total" &&
                    "text-blue-500 border-b border-blue-500"
                  }`}
                  onClick={() => handleViewChange("total")}
                >
                  <Database size={18} className="mr-2" />
                  <div className="flex items-center justify-center">
                    Total (
                    {isLoading ? (
                      <ImSpinner9 className="animate-spin" />
                    ) : (
                      data?.counts?.total
                    )}
                    )
                  </div>
                </div>

                <div
                  className={`total-leads font-normal flex hover:text-blue-500 items-center px-1 pb-[3px] ${
                    viewType === "saved" &&
                    "text-blue-500 border-b border-blue-500"
                  }`}
                  onClick={() => handleViewChange("saved")}
                >
                  <Save size={18} className="mr-2" />
                  <div className="flex items-center justify-center">
                    Saved (
                    {isLoading ? (
                      <ImSpinner9 className="animate-spin " />
                    ) : (
                      data?.counts?.saved
                    )}
                    )
                  </div>
                </div>
              </div>
            </div>
          </span>
        </div>

        <div className="flex py-2 text-gray-800">
          <div className="flex mr-2 share">
            <span className="btn cursor-pointer py-1 pl-2 pr-3 flex items-center border border-gray-300 hover:border-blue-500 hover:text-blue-500 rounded-sm font-medium text-[14px]">
              <Forward size={17} className="mr-1" />
              <span className="">Share</span>
            </span>
          </div>

          {/* Layout Toggle Button */}
          <div className="relative flex mr-2 text-gray-800 layout">
            <span
              onClick={handleLayoutClick}
              ref={layoutToggleRef}
              className={`btn cursor-pointer py-1 pl-2 pr-3 flex items-center border  hover:border-blue-500 hover:text-blue-500 rounded-sm font-medium text-[14px]
              ${
                isLayoutActive
                  ? "border-blue-500 text-blue-500"
                  : "border-gray-300"
              }`}
            >
              <Eye size={16} className="mr-1 mt-[2px]" />
              <span className="">Layout</span>
              <ChevronDown size={17} className="ml-3 mt-[2px]" />
            </span>
          </div>

          <div className="absolute z-30 top-[735px] right-[100px] sm:top-[200px] md:right-[100px] sm:right-[90px] lg:right-[120px] lg:top-[158px]">
            {isLayoutVisible && <LayoutDown ref={layoutRef} />}
          </div>

          <div
            onClick={handleRelevanceClick}
            ref={relevanceToggleRef}
            className="flex mr-2 relevance"
          >
            <span
              className={`btn relative cursor-pointer py-1 pl-2 pr-3 flex items-center border hover:border-blue-500 hover:text-blue-500 rounded-sm font-medium text-[14px]  
          ${
            isRelevanceActive
              ? "border-blue-500 text-blue-500"
              : "border-gray-300"
          }`}
            >
              <ArrowDownNarrowWide size={16} className="mr-1 mt-[2px]" />
              <span className="my-auto">Relevance</span>
              <ChevronDown size={17} className="ml-2 mt-[2px]" />
            </span>
          </div>

          <div className="absolute z-30 top-[735px] right-[10px] sm:top-[200px] sm:right-[50px] lg:top-[158px] lg:right-[10px]">
            {isRelevanceVisible && <RelevanceDown ref={relevanceRef} />}
          </div>
        </div>
      </div>
    </div>
  );
}

export default LeadRightTopbar;
