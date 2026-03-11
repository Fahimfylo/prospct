import { ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useState } from "react";

function CompanyPagination({ currentPage: controlledPage, totalPages, onPageChange }) {
  const [internalPage, setInternalPage] = useState(1);
  const currentPage = controlledPage ?? internalPage;
  const setCurrentPage = onPageChange ?? setInternalPage;

  const goToPage = (page) => {
    const clamped = Math.max(1, Math.min(totalPages || 1, page));
    setCurrentPage(clamped);
  };

  return (
    <div className="mt-4 flex space-x-1 justify-center items-center text-gray-700">
      <button
        className="cursor-pointer p-1 px-2 py-1 bg-white text-center hover:text-sky-500 border hover:border-sky-500 rounded-sm transition-colors duration-300"
        onClick={() => goToPage(currentPage - 1)}
        disabled={currentPage <= 1}
        type="button"
      >
        <ChevronLeft size={16} className="text-sm " />
      </button>
      <span className="flex border rounded-sm bg-white items-center hover:border-sky-500 transition-colors duration-300">
        <input
          className="w-8 py-[3px] px-2 rounded-md"
          type="number"
          min={1}
          max={totalPages || 1}
          value={currentPage}
          onChange={(e) => goToPage(Number(e.target.value))}
        />
        <ChevronUp
          size={16}
          className="text-sm w-8 cursor-pointer"
          onClick={() => goToPage(currentPage + 1)}
        />
      </span>
      <button
        className="cursor-pointer p-1 px-2 py-1 bg-white text-center hover:text-sky-500 border hover:border-sky-500 rounded-sm transition-colors duration-300"
        onClick={() => goToPage(currentPage + 1)}
        disabled={totalPages ? currentPage >= totalPages : false}
        type="button"
      >
        <ChevronRight size={16} className="text-sm" />
      </button>
    </div>
  );
}

export default CompanyPagination;
