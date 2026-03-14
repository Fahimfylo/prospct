require('dotenv').config();
const mongoose = require('mongoose');
const SavedContacts = require('./models/SavedContacts');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    const item = await SavedContacts.findOne().lean();
    if (!item) {
      console.log('No saved items found');
      process.exit(0);
    }
    console.log('Saved item:', JSON.stringify(item, null, 2));
    if (item.listIds) {
      console.log('listIds types:', item.listIds.map((i) => ({ val: i, type: typeof i, toString: String(i) }))); 
    }
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
