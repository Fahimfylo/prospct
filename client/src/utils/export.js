import { Parser } from "@json2csv/plainjs";

// Single function to convert JSON data to CSV and trigger download
export const exportToCSV = (
  data,
  filename = "export_data.csv",
  fields = []
) => {
  const defaultFields = [
    "person_name",
    "organization_name",
    "organization_website_url",
    "organization_linkedin_numerical_urls",
    "organization_facebook_url",
    "organization_twitter_url",
    "person_email",
    "person_phone",
    "person_location_city",
    "organization_num_current_employees",
    "organization_industries",
    "organization_relevant_keywords_str",
  ];

  try {
    // Use default fields if none are provided
    const fieldsToUse = fields.length > 0 ? fields : defaultFields;

    // Select only the fields you want from each data item
    const filteredData = data.map((item) => {
      const filteredItem = {};
      fieldsToUse.forEach((field) => {
        filteredItem[field] = item._source && item._source[field];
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
