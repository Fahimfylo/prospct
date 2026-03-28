import React from "react";
import { ClipboardList } from "lucide-react"; // Example icon from lucide-react

const EmptyPage = ({
  title = "No data found",
  description = "Your workspace is empty. Start by adding new items to this section.",
  icon: Icon = ClipboardList,
}) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] w-full max-w-2xl mx-auto p-12 bg-white border border-gray-100 rounded-3xl shadow-sm">
      {/* Icon Container */}
      <div className="flex items-center justify-center w-20 h-20 mb-8 rounded-full bg-blue-50">
        <Icon className="w-10 h-10 text-blue-500" strokeWidth={1.5} />
      </div>

      {/* Dynamic Text Content */}
      <div className="text-center">
        <h2 className="mb-3 text-xl font-bold text-gray-900 tracking-tight">
          {title}
        </h2>
        <p className="max-w-md mx-auto text-sm leading-relaxed text-gray-500">
          {description}
        </p>
      </div>
    </div>
  );
};

export default EmptyPage;
