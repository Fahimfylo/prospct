import { GoTriangleLeft, GoTriangleRight } from "react-icons/go";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import useStore from "../../store/store";
import { useEffect } from "react";
import { toast } from "react-toastify";

export default function Pagination({ data, viewType: viewTypeProp }) {
  const { filters, setFilters } = useStore();
  const currentPage = filters.currentPage || 1;
  const itemPerPage = filters.limit || 25;
  const activeViewType = viewTypeProp || filters.viewType;

  // Pick totalData based on viewType
  let totalData;
  if (activeViewType === "total") {
    totalData = data?.total;
  } else if (activeViewType === "saved") {
    totalData = data?.saved;
  } else {
    totalData = data?.new ?? data?.total;
  }

  // Safety guard: NaN/undefined → 1
  const totalPages = Number.isFinite(Math.ceil(totalData / itemPerPage))
    ? Math.ceil(totalData / itemPerPage)
    : 1;

  const { user } = useStore();
  const isFreePlan = user?.plan?.name?.toLowerCase() === "free";
  const maxPageForAlert = isFreePlan ? 3 : totalPages;

  // ─── DEBUG ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    //console.log("📊 [Pagination] counts =", data);
  }, [currentPage, totalData, totalPages, itemPerPage, data, activeViewType]);

  // Force all users to 25 items per page
  useEffect(() => {
    if (filters.limit !== 25) {
      setFilters("limit", 25);
    }
  }, [filters.limit, setFilters]);
  // ──────────────────────────────────────────────────────────────────────────

  const showAlert = () => {
    toast.warning(
      "You are on a limited version of Prospct which allows viewing up to 3 pages of Prospects."
    );
  };

  const goToPage = (page) => {
    if (page < 1 || page > totalPages) return;
    if (page > maxPageForAlert) {
      showAlert();
      return;
    }
    console.log(`🔄 [Pagination] → page ${page}`);
    setFilters("currentPage", page);
  };

  const handleItemsPerPageChange = (e) => {
    // All users are limited to 25 items per page
    return;
  };

  // ─── Windowed page numbers ─────────────────────────────────────────────────
  const getPageNumbers = () => {
    const delta = 2; // pages to show on each side of current
    const range = [];
    const rangeWithDots = [];

    const start = Math.max(1, currentPage - delta);
    const end = Math.min(totalPages, currentPage + delta);

    for (let i = start; i <= end; i++) range.push(i);

    if (start > 1) {
      rangeWithDots.push(1);
      if (start > 2) rangeWithDots.push("...");
    }

    rangeWithDots.push(...range);

    if (end < totalPages) {
      if (end < totalPages - 1) rangeWithDots.push("...");
      rangeWithDots.push(totalPages);
    }

    return rangeWithDots;
  };

  const pageNumbers = getPageNumbers();

  return (
    <div className="flex flex-col items-center gap-2 py-3 sm:flex-row sm:justify-between sm:px-3">
      {/* Items per page */}
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <span>Show</span>
        <select
          value={25}
          className="px-2 py-1 text-sm border border-gray-300 rounded-sm focus:outline-none focus:border-blue-500 hover:border-blue-400"
        >
          <option value={25}>25</option>
          <option value={50} disabled className="text-gray-400">50</option>
          <option value={100} disabled className="text-gray-400">100</option>
        </select>
        <span>per page</span>
        {totalData !== undefined && (
          <span className="ml-2 text-xs text-gray-400">
            {totalData.toLocaleString()} results
          </span>
        )}
      </div>

      {/* Page navigation */}
      {totalData > itemPerPage && (
        <div className="flex items-center gap-1 flex-wrap">
          {/* First */}
          <button
            onClick={() => goToPage(1)}
            disabled={currentPage === 1}
            title="First page"
            className="p-1 rounded-sm border border-gray-300 text-gray-500 hover:border-blue-500 hover:text-blue-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronsLeft size={16} />
          </button>

          {/* Prev */}
          <button
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage === 1}
            title="Previous page"
            className="p-1 rounded-sm border border-gray-300 text-gray-500 hover:border-blue-500 hover:text-blue-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <GoTriangleLeft className="text-base" />
          </button>

          {/* Windowed page numbers */}
          {pageNumbers.map((page, idx) =>
            page === "..." ? (
              <span
                key={`dots-${idx}`}
                className="px-1 text-gray-400 text-sm select-none"
              >
                …
              </span>
            ) : (
              <button
                key={page}
                onClick={() => goToPage(page)}
                className={`min-w-[32px] h-[30px] px-2 text-sm rounded-sm border transition-colors ${
                  page === currentPage
                    ? "bg-blue-500 text-white border-blue-500 font-semibold"
                    : "border-gray-300 text-gray-600 hover:border-blue-500 hover:text-blue-500"
                }`}
              >
                {page}
              </button>
            )
          )}

          {/* Next */}
          <button
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= totalPages}
            title="Next page"
            className="p-1 rounded-sm border border-gray-300 text-gray-500 hover:border-blue-500 hover:text-blue-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <GoTriangleRight className="text-base" />
          </button>

          {/* Last */}
          <button
            onClick={() => goToPage(totalPages)}
            disabled={currentPage >= totalPages}
            title="Last page"
            className="p-1 rounded-sm border border-gray-300 text-gray-500 hover:border-blue-500 hover:text-blue-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronsRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
