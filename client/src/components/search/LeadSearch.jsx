import LeadSearchFilter from "./LeadSearchFilter";
import LeadRightSec from "./LeadRightSec";
import SaveLeads from "./SaveLeads";
import { useState } from "react";
import Exports from "./Exports";
import LeadProfile from "./LeadProfile";

export default function LeadsSearch({ filterName }) {
  const [hoveredText, setHoveredText] = useState("");
  const [hoveredPosition, setHoveredPosition] = useState({});
  const [dataItem, setDataItem] = useState(null);

  const handleMouseEnter = (e) => {
    const textElement = e.currentTarget;
    const text = textElement.textContent || "";

    if (textElement.scrollWidth > textElement.clientWidth) {
      const { left, top, height } = textElement.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // Calculate the default tooltip position (below the text)
      let tooltipLeft = left;

      let tooltipTop = top + window.scrollY + height + 5;

      // Adjust the position if the tooltip would go off the right edge of the screen
      const tooltipWidth = textElement.scrollWidth;
      if (tooltipLeft + tooltipWidth > viewportWidth) {
        tooltipLeft = viewportWidth - tooltipWidth - 10;
      }

      // Adjust the position if the tooltip would go off the bottom edge of the screen
      const tooltipHeight = height;
      if (tooltipTop + tooltipHeight > viewportHeight) {
        tooltipTop = top + window.scrollY - tooltipHeight - 5;
      }

      // Ensure the tooltip does not go off the left edge of the screen
      if (tooltipLeft < 0) {
        tooltipLeft = 10; // Use a smaller padding
      }

      setHoveredPosition({ left: tooltipLeft, top: tooltipTop });
      setHoveredText(text);
    }
  };

  const handleMouseLeave = () => {
    setHoveredText("");
  };

  return (
    <div className="flex-1 overflow-hidden">
      <div
        className="block overflow-hidden sm:flex bg-gray-50 h-full"
      >
        <LeadSearchFilter filterName={filterName} />
        <LeadRightSec
          handleMouseEnter={handleMouseEnter}
          handleMouseLeave={handleMouseLeave}
          setDataItem={setDataItem}
        />
      </div>
      <LeadProfile dataItem={dataItem} />
      <SaveLeads />
      {/* <ExportLeads/> */}
      <Exports />

      {/* Hovered Text Display */}
      {hoveredText && (
        <div
          className="text-sm text-white bg-gray-900"
          style={{
            position: "absolute",
            left: hoveredPosition.left,
            top: hoveredPosition.top,
            padding: "5px 10px",
            border: "1px solid gray",
            borderRadius: "4px",
            zIndex: 1000,
            boxShadow: "0px 0px 10px rgba(0, 0, 0, 0.1)",
            whiteSpace: "wrap",
          }}
        >
          {hoveredText}
        </div>
      )}
    </div>
  );
}
