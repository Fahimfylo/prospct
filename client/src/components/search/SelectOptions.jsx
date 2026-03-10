import { ChevronDown, Lock } from "lucide-react";

export default function SelectOptions({
  dropdownRef,
  isAdvanceVisible,
  handleAdvanceClick,
  numberPeopleValue,
  handlePeopleChange,
  numberPagesValue,
  handlePagesChange,
  onSelectAllCheckBox,
  onApplySelection,
  onClearCheckedItems,
}) {
  return (
    <div
      ref={dropdownRef}
      onClick={(e) => e.stopPropagation()}
      className="absolute z-30 text-sm font-semibold text-gray-800 bg-white border shadow-md select-options w-72 text-md"
    >
      <div
        className="px-4 py-2 transition-colors delay-75 border-b rounded-t-sm cursor-pointer hover:bg-blue-500 hover:text-white"
        onClick={onSelectAllCheckBox}
      >
        Select this page
      </div>
      <div className="flex items-center justify-between px-4 py-2 transition-colors delay-75 border-b cursor-pointer hover:bg-blue-500 hover:text-white">
        <span>
          <span>Select all people </span>
          <span>(25)</span>
        </span>
        <Lock size={15} />
      </div>
      <div
        onClick={handleAdvanceClick}
        className="flex items-center justify-between px-4 pt-2 pb-3 text-blue-500 cursor-pointer"
      >
        <span>Advance options</span>
        <ChevronDown size={18} />
      </div>
      {isAdvanceVisible && (
        <div className="px-4 py-2 ">
          <div className="flex items-center justify-between my-1">
            <span>Select number of people</span>
            <input
              type="number"
              value={numberPeopleValue}
              onChange={handlePeopleChange}
              className="px-1 border border-gray-300 rounded-sm w-14 focus:outline-none focus:border-blue-500"
              min="0"
              step="1"
            />
          </div>
          <div className="flex items-center justify-between py-2 my-1">
            <span>Select number of pages</span>
            <input
              type="number"
              value={numberPagesValue}
              onChange={handlePagesChange}
              className="px-1 border border-gray-300 rounded-sm w-14 focus:outline-none focus:border-blue-500"
              min="0"
              step="1"
            />
          </div>
          <button
            type="button"
            className="w-full px-2 py-1 mt-1 mb-2 text-white bg-blue-500 rounded-sm"
            onClick={onApplySelection}
          >
            Apply selection
          </button>
        </div>
      )}
      <div
        className="px-4 py-2 transition-colors delay-75 border-t-2 rounded-b-sm cursor-pointer hover:bg-blue-500 hover:text-white"
        onClick={onClearCheckedItems}
      >
        Clear selection
      </div>
    </div>
  );
}
