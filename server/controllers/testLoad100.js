const mongoose = require("mongoose");
const Contacts_V5 = require("../../server/models/Contacts");

mongoose.connect("mongodb://RafshanAdmin:1234@75.119.131.143:27017/prospct?authSource=admin", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const loadTestData = async () => {
  try {
    console.log("--- Fetching first 100 records from 61M total ---");

    const results = await Contacts_V5.find({}).limit(100).lean().exec();

    console.log(`Successfully loaded ${results.length} records.`);
    console.dir(results.slice(0, 5), { depth: null, colors: true });

    const tableData = results.map((item) => ({
      ID: item._id,
      Name: item._source?.person_name || "N/A",
      Title: item._source?.person_title || "N/A",
      Organization: item._source?.organization_name || "N/A",
    }));
    console.table(tableData);

    process.exit(0);
  } catch (error) {
    console.error("Error loading initial data:", error);
    process.exit(1);
  }
};

loadTestData();
