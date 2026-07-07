import { ChevronDown, Lock } from "lucide-react";

const FREE_USER_LIMIT = 75;

export default function SelectOptions({
  dropdownRef,
  isAdvanceVisible,
  handleAdvanceClick,
  numberPeopleValue,
  handlePeopleChange,
  onSelectAllCheckBox,
  onApplySelection,
  onClearCheckedItems,
  hideAdvanceOptions,
  totalCount = 0,
  onPageCount = 0,
  onSelectAllPeople,
  isFreeUser,
  entityLabel = "people",
}) {
  const displayCount = isFreeUser
    ? Math.min(totalCount, FREE_USER_LIMIT)
    : totalCount;

  return (
    <div
      ref={dropdownRef}
      onClick={(e) => e.stopPropagation()}
      className="absolute z-50 text-sm font-semibold text-gray-800 bg-white border shadow-md select-options w-72 text-md"
    >
      <div
        className="px-4 py-2 transition-colors delay-75 border-b rounded-t-sm cursor-pointer hover:bg-blue-500 hover:text-white"
        onClick={onSelectAllCheckBox}
      >
        Select this page ({onPageCount})
      </div>
      <div
        onClick={onSelectAllPeople}
        className="flex items-center justify-between px-4 py-2 transition-colors delay-75 border-b cursor-pointer hover:bg-blue-500 hover:text-white"
      >
        <span>
          <span>Select all {entityLabel}</span>
          <span>({displayCount.toLocaleString()})</span>
        </span>
      </div>
      {!hideAdvanceOptions && (
        <>
          <div
            onClick={handleAdvanceClick}
            className="flex items-center justify-between px-4 pt-2 pb-3 text-blue-500 cursor-pointer"
          >
            <span>Advance options</span>
            <ChevronDown size={18} />
          </div>
          {isAdvanceVisible && (
            <div className="px-4 py-2">
              <div className="flex items-center justify-between my-1">
                <span>Select number of people</span>
                <input
                  type="number"
                  value={numberPeopleValue}
                  onChange={handlePeopleChange}
                  className="px-2 py-1 border border-gray-300 rounded-sm w-20 focus:outline-none focus:border-blue-500"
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
        </>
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
