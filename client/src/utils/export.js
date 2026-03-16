import { Parser } from "@json2csv/plainjs";

// Single function to convert JSON data to CSV and trigger download
export const exportToCSV = (
  data,
  filename = "export_data.csv",
  fields = []
) => {
  if (!Array.isArray(data) || data.length === 0) {
    console.warn("No data to export");
    return;
  }

  const getSource = (item) => (item && item._source ? item._source : item || {});
  const sample = getSource(data[0]);

  // Choose which fields to export.
  // If no fields are passed in, fall back to the shape of the first item.
  const fieldsToUse =
    fields.length > 0
      ? fields
      : Object.keys(sample).filter(
          (key) => key !== "_id" && typeof sample[key] !== "object",
        );

  try {
    // Select only the fields you want from each data item
    const filteredData = data.map((item) => {
      const source = getSource(item);
      const filteredItem = {};
      fieldsToUse.forEach((field) => {
        filteredItem[field] = source[field];
      });
      return filteredItem;
    });

    // Convert the filtered data to CSV
    const parser = new Parser();
    const csv = parser.parse(filteredData, { fields: fieldsToUse });

    // Trigger file download
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    if (navigator.msSaveBlob) {
      // For IE 10+
      navigator.msSaveBlob(blob, filename);
    } else {
      const link = document.createElement("a");
      if (link.download !== undefined) {
        // Feature detection
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    }
  } catch (err) {
    console.error("Error exporting data to CSV:", err);
  }
};
