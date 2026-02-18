import { X } from "lucide-react";
import { FaBarsStaggered } from "react-icons/fa6";
import { useState } from "react";
import { Search } from "lucide-react";

function SearchHeader() {
  const [isOpen, setIsOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  const toggleVisibility = () => {
    setIsOpen(!isOpen);
  };

  return (
    <nav className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
      {/* Left section: Title + Search */}
      <div
        id="second-section-header"
        className="hidden lg:flex items-center gap-4 ml-4"
      >
        <div className="text-2xl font-semibold">Search</div>

        <div className="relative w-80">
          {/* Input field */}
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            className="w-full pl-8 pr-3 py-2 text-sm rounded-md border border-gray-300 bg-white focus:outline-none transition"
          />

          {/* Search icon */}
          {!isFocused && searchValue === "" && (
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              size={16}
            />
          )}
        </div>
      </div>

      {/* Right section: Mobile menu */}
      <div className="flex mx-3">
        <div className="sm:ml-0">
          <FaBarsStaggered
            size={20}
            onClick={toggleVisibility}
            className="mt-2 text-lg text-gray-700 cursor-pointer sm:hidden"
          />
        </div>

        <div
          className={`absolute sm:flex w-full sm:w-auto top-0 left-0 h-full sm:relative bg-white sm:transition-all duration-300 z-40 sm:translate-y-0 ${
            isOpen ? "translate-y-0" : "-translate-y-full"
          }`}
        >
          <div className="px-4 py-4 mb-4 text-xl text-white sm:hidden bg-sky-600">
            <div className="flex justify-between">
              <div>Filter</div>
              <X onClick={toggleVisibility} className="cursor-pointer" />
            </div>
          </div>

          <div
            onClick={toggleVisibility}
            className="text-[13px] mx-4 sm:mx-0 sm:mr-0 sm:border border-gray-400 py-3 sm:py-[5px] px-4 w-full sm:w-24 rounded-l-[2px] cursor-pointer hover:bg-sky-100 sm:hover:bg-white sm:hover:text-sky-500 hover:border-blue-500 transition-colors duration-500"
          >
            Leads
          </div>

          <div
            onClick={toggleVisibility}
            className="text-[13px] mx-4 sm:mx-0 sm:mr-3 sm:border-y sm:border-r border-gray-400 py-3 sm:py-[5px] px-4 w-full sm:w-24 rounded-r-[2px] cursor-pointer hover:bg-sky-100 sm:hover:bg-white sm:hover:text-sky-500 hover:border-blue-500 transition-colors duration-500"
          >
            Companies
          </div>

          <div
            onClick={toggleVisibility}
            className="text-[13px] mx-4 sm:mx-0 sm:mr-3 sm:border border-gray-400 py-3 sm:py-[5px] px-4 rounded-[2px] cursor-pointer hover:bg-sky-100 sm:hover:bg-white sm:hover:text-sky-500 hover:border-blue-500 transition-colors duration-500"
          >
            Saved search
          </div>

          <div
            onClick={toggleVisibility}
            className="text-[13px] mx-4 sm:mx-0 sm:mr-3 sm:border border-gray-400 py-3 sm:py-[5px] px-4 rounded-[2px] cursor-pointer hover:bg-sky-100 sm:hover:bg-white sm:hover:text-sky-500 hover:border-blue-500 transition-colors duration-500"
          >
            Recent activity
          </div>
        </div>
      </div>
    </nav>
  );
}

export default SearchHeader;
