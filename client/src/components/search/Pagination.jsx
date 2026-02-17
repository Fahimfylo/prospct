import { GoTriangleLeft, GoTriangleRight } from "react-icons/go";
import useStore from "../../store/store";

export default function Pagination({ data }) {
  const { filters, setFilters } = useStore();
  const currentPage = filters.currentPage;
  const itemPerPage = 25;
  let totalData;

  if (filters.viewType === "total") {
    totalData = data?.total;
  } else if (filters.viewType === "saved") {
    totalData = data?.saved;
  } else if (filters.viewType === "new") {
    totalData = data?.new;
  }

  const totalPages = Math.ceil(totalData / itemPerPage);
  const maxPageForAlert = 10;

  // This function displays the alert if the page is greater than 10
  const showAlert = () => {
    alert(
      "You are on a limited version of Prospct which allows viewing up to 10 pages of Prospects. You can still request any number of Net New leads less than or equal to your remaining lead credits."
    );
  };

  const handlePageChange = (e) => {
    const newPage = Number(e.target.value);
    if (newPage > 0 && newPage <= totalPages) {
      if (newPage > maxPageForAlert) {
        showAlert();
      } else {
        setFilters("currentPage", newPage);
      }
    }
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setFilters("currentPage", currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      if (currentPage >= maxPageForAlert) {
        showAlert();
      } else {
        setFilters("currentPage", currentPage + 1);
      }
    }
  };

  return (
    <div className="flex items-center justify-center mt-4 space-x-1 text-gray-700">
      <button
        className="p-1 px-2 py-1 text-center transition-colors duration-300 bg-white border rounded-sm cursor-pointer hover:text-sky-500 hover:border-sky-500"
        onClick={handlePreviousPage}
        disabled={currentPage === 1}
      >
        <GoTriangleLeft className="text-lg" />
      </button>
      <div className="flex items-center transition-colors duration-300 bg-white border rounded-sm hover:border-sky-500">
        <select
          className="w-12 px-2 py-1 rounded-md"
          value={currentPage}
          onChange={handlePageChange}
        >
          {Array.from(
            { length: totalPages > 100 ? 100 : totalPages },
            (_, i) => i + 1
          ).map((pageNumber) => (
            <option key={pageNumber} value={pageNumber}>
              {pageNumber}
            </option>
          ))}
        </select>
      </div>
      <div
        className="px-2 py-1 text-center transition-colors duration-300 bg-white border rounded-sm cursor-pointer hover:text-sky-500 hover:border-sky-500"
        onClick={handleNextPage}
      >
        <GoTriangleRight className="text-lg" />
      </div>
    </div>
  );
}
