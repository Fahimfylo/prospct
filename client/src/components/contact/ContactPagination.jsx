import { ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useState } from "react";

function ContactPagination() {
  const [currentPage, setCurrentPage] = useState(1);
  return (
    <div className="mt-4 flex space-x-1 justify-center items-center text-gray-700">
      <span className="cursor-pointer p-1 px-2 py-1 bg-white text-center hover:text-sky-500 border hover:border-sky-500 rounded-sm transition-colors duration-300">
        <ChevronLeft size={16} className="text-sm " />
      </span>
      <span className="flex border rounded-sm bg-white items-center hover:border-sky-500 transition-colors duration-300">
        <input
          className="w-8 py-[3px] px-2 rounded-md"
          type="text"
          value={1}
          onChange={(e) => setCurrentPage(e.target.value)}
        />
        <ChevronUp size={16} className="text-sm w-8 cursor-pointer" />
      </span>
      <span className="cursor-pointer p-1 px-2 py-1 bg-white text-center hover:text-sky-500 border hover:border-sky-500 rounded-sm transition-colors duration-300">
        <ChevronRight size={16} className="text-sm" />
      </span>
    </div>
  );
}

export default ContactPagination;
