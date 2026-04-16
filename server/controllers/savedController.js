const SavedItem = require("../models/SavedItem");
const SavedContacts = require("../models/SavedContacts");
const Contacts_V5 = require("../models/Contacts");
const User = require("../models/User");
const List = require("../models/List");
const redisClient = require("../redisClient");

const savedController = {
  // Save or update items for a user
  addSavedItems: async (req, res) => {
    const { savedItems, listNames = [] } = req.body;
    // Multi-tenant: saved items belong to workspace owner
    const userId = req.workspaceOwner;

    if (!userId || !savedItems) {
      return res
        .status(400)
        .json({ error: "User ID and saved item are required" });
    }

    // Ensure savedItems is always an array
    const itemsToSave = Array.isArray(savedItems) ? savedItems : [savedItems];

    if (itemsToSave.length === 0) {
      return res.status(400).json({ error: "No valid items to save" });
    }

    try {
      // Step 1: If lists are provided, create or fetch them
      let listIds = [];
      if (listNames.length > 0) {
        const lists = await createOrFetchLists(userId, listNames);
        listIds = lists.map((list) => list._id);
      }

      // Step 2: Prepare bulk operation for saving items
      const bulkOps = itemsToSave.map((item) => {
        const contactId = typeof item === "object" && item._id ? item._id : String(item);
        return {
          updateOne: {
            filter: { userId, contactId },
            update: {
              $setOnInsert: {
                userId,
                contactId,
              },
              $addToSet: { listIds: { $each: listIds } },
            },
            upsert: true,
          },
        };
      });

      // Step 3: Execute bulk operation (main save path)
      const result = await SavedItem.bulkWrite(bulkOps);

      // (Optional) Keep legacy /contacts backing store in sync by writing to SavedContacts too.
      try {
        const savedContactsOps = itemsToSave.map((item) => {
          const contactId = typeof item === "object" && item._id ? item._id : String(item);
          return {
            updateOne: {
              filter: { userId, contactId },
              update: {
                $setOnInsert: { userId, contactId },
                $addToSet: { listIds: { $each: listIds } },
              },
              upsert: true,
            },
          };
        });

        if (savedContactsOps.length > 0) {
          await SavedContacts.bulkWrite(savedContactsOps);
        }
      } catch (syncErr) {
        console.error("Failed to sync saved items to SavedContacts:", syncErr);
      }

      // Invalidate search cache for this user so saved counts/flags update immediately
      try {
        const pattern = `search:v2:${userId}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys && keys.length > 0) {
          await redisClient.del(keys);
        }
      } catch (cacheError) {
        console.error("Failed to clear search cache after saving items:", cacheError);
      }

      res.status(200).json({
        message: "Items saved successfully",
        inserted: result.upsertedCount,
        modified: result.modifiedCount,
      });
    } catch (error) {
      console.log("Error saving data:", error);
      res.status(500).json({ error: "Failed to save items" });
    }
  },

  // Get saved items for a user
  getList: async (req, res) => {
    try {
      // Multi-tenant: saved items belong to workspace owner
      const userId = req.workspaceOwner;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      // Fetch all saved contacts for the user (contact page path uses SavedContacts)
      const savedItems = await SavedContacts.find({ userId }).populate("contactId");

      const totalSavedItems = savedItems.length;

      res.status(200).json({
        data: savedItems,
        totalSavedItems,
      });
    } catch (error) {
      console.log("Error getting data:", error);
      res.status(500).json({ error: "Failed to get saved items" });
    }
  },

  // Delete saved items for a user (by contact IDs) and clear cache
  deleteSavedItems: async (req, res) => {
    try {
      // Multi-tenant: saved items belong to workspace owner
      const userId = req.workspaceOwner;
      const { contactIds = [] } = req.body;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      if (!Array.isArray(contactIds) || contactIds.length === 0) {
        return res.status(400).json({ error: "contactIds must be a non-empty array" });
      }

      const contactObjectIds = contactIds.map((id) => String(id));

      await SavedItem.deleteMany({ userId, contactId: { $in: contactObjectIds } });
      await SavedContacts.deleteMany({ userId, contactId: { $in: contactObjectIds } });

      const pattern = `search:v2:${userId}:*`;
      const keys = await redisClient.keys(pattern);
      if (keys && keys.length > 0) await redisClient.del(keys);

      res.status(200).json({
        message: "Saved items removed successfully",
      });
    } catch (error) {
      console.log("Error deleting saved items:", error);
      res.status(500).json({ error: "Failed to delete saved items" });
    }
  }
};

module.exports = savedController;

// function to save or fetch list
async function createOrFetchLists(userId, listNames) {
  // Fetch existing lists that match the list names for the given user
  const existingLists = await List.find({ userId, name: { $in: listNames } });

  // Get the names of the existing lists
  const existingListNames = existingLists.map((list) => list.name);

  // Filter out new list names that don't exist yet
  const newLists = listNames
    .filter((name) => !existingListNames.includes(name))
    .map((name) => ({
      userId,
      name,
      slug: name.toLowerCase().replace(/\s+/g, "-"),
    }));

  // Insert new lists into the database
  let insertedLists = [];
  if (newLists.length > 0) {
    insertedLists = await List.insertMany(newLists);
  }

  // Combine existing and newly created lists
  const allLists = [...existingLists, ...insertedLists];

  // Return both the existing and newly created lists
  return allLists;
}
