const mongoose = require("mongoose");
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

    console.log(`[addSavedItems] User: ${userId}, received ${Array.isArray(savedItems) ? savedItems.length : 1} items to save`);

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
        const lists = await createOrFetchLists(userId, listNames, "contacts");
        listIds = lists.map((list) => list._id);
      }

      // Step 2: Extract contactIds from items
      const contactIds = itemsToSave.map(item =>
        typeof item === "object" && item._id ? item._id : String(item)
      );

      // Step 3: Fetch full data from Contacts_V5
      console.log(`[addSavedItems] Fetching ${contactIds.length} contacts from Contacts_V5`);
      const contactsData = await Contacts_V5.find({ _id: { $in: contactIds } }).lean();
      const contactsMap = new Map(contactsData.map(c => [c._id, c]));
      console.log(`[addSavedItems] Fetched ${contactsData.length} contacts from Contacts_V5`);

      // Step 4: Prepare bulk operation for saving items with full data from Contacts_V5
      const bulkOps = itemsToSave.map((item) => {
        const contactId = typeof item === "object" && item._id ? item._id : String(item);
        const contactData = contactsMap.get(contactId);

        console.log(`[addSavedItems] Processing item - contactId: ${contactId}, hasData: !!contactData`);

        if (!contactData) {
          console.warn(`[addSavedItems] Contact not found in Contacts_V5: ${contactId}`);
          return null;
        }

        return {
          updateOne: {
            filter: { userId, contactId },
            update: {
              $setOnInsert: {
                userId,
                contactId,
                contactData,
              },
              $addToSet: { listIds: { $each: listIds } },
            },
            upsert: true,
          },
        };
      }).filter(op => op !== null);

      console.log(`[addSavedItems] Prepared ${bulkOps.length} bulk operations`);

      // Step 5: Execute bulk operation on SavedContacts
      const result = await SavedContacts.bulkWrite(bulkOps);

      // Step 4: Automatically remove duplicates by contactId
      const duplicates = await SavedContacts.aggregate([
        { $match: { userId } },
        { $group: { _id: "$contactId", count: { $sum: 1 }, docs: { $push: "$_id" } } },
        { $match: { count: { $gt: 1 } } }
      ]);

      if (duplicates.length > 0) {
        console.log(`[addSavedItems] Found ${duplicates.length} duplicate contactIds, cleaning up...`);
        for (const dup of duplicates) {
          // Keep the first one, delete the rest
          const [keep, ...remove] = dup.docs;
          await SavedContacts.deleteMany({ _id: { $in: remove } });
          console.log(`[addSavedItems] Deleted ${remove.length} duplicates for contactId: ${dup._id}`);
        }
      }

      // Clear Redis caches
      try {
        const pattern = `search:v3:${userId}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys && keys.length > 0) {
          await redisClient.del(keys);
        }
        await redisClient.del(`savedIds:${userId}`);
      } catch (cacheError) {
        console.error("Failed to clear Redis cache after saving items:", cacheError);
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

      // Fetch all saved contacts for the user
      const savedItems = await SavedContacts.find({ userId })
        .select("contactId contactData userId listIds createdAt updatedAt")
        .lean();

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

  // Delete saved items for a user
  deleteSavedItems: async (req, res) => {
    try {
      const userId = req.workspaceOwner;
      const { contactIds } = req.body;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      if (!contactIds || contactIds.length === 0) {
        return res.status(400).json({ error: "Contact IDs are required" });
      }

      console.log("[Delete Controller] Deleting SavedContacts documents by contactId:", contactIds);

      // Delete from SavedContacts by contactId (Elasticsearch ID)
      const savedContactsResult = await SavedContacts.deleteMany({
        userId,
        contactId: { $in: contactIds },
      });

      console.log("[Delete Controller] Deleted from SavedContacts:", savedContactsResult.deletedCount);

      // Clear Redis caches (non-critical, don't fail if this fails)
      try {
        const pattern = `search:v3:${userId}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys && keys.length > 0) await redisClient.del(keys);
        await redisClient.del(`savedIds:${userId}`);
      } catch (cacheError) {
        console.error("[Delete Controller] Failed to clear Redis cache:", cacheError);
        // Continue anyway - cache clearing is non-critical
      }

      res.status(200).json({
        message: "Saved items removed successfully",
        deleted: savedContactsResult.deletedCount,
      });
    } catch (error) {
      console.error("[Delete Controller] Error:", error);
      res.status(500).json({ error: "Failed to delete saved items" });
    }
  },

  // Delete ALL saved items for a user
  deleteAllSavedItems: async (req, res) => {
    try {
      const userId = req.workspaceOwner;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      // Delete all saved contacts for this user from SavedContacts only
      const savedContactsResult = await SavedContacts.deleteMany({ userId });

      // Clear Redis caches (non-critical, don't fail if this fails)
      try {
        const pattern = `search:v3:${userId}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys && keys.length > 0) await redisClient.del(keys);
        await redisClient.del(`savedIds:${userId}`);
      } catch (cacheError) {
        console.error("[DeleteAll] Failed to clear Redis cache:", cacheError);
        // Continue anyway - cache clearing is non-critical
      }

      console.log(`[DeleteAll] Deleted ${savedContactsResult.deletedCount} from SavedContacts`);

      res.status(200).json({
        message: "All saved items removed successfully",
        deleted: savedContactsResult.deletedCount,
      });
    } catch (error) {
      console.error("[DeleteAll Controller] Error:", error);
      res.status(500).json({ error: "Failed to delete all saved items" });
    }
  },

  // Clean up duplicate contacts for a user
  cleanupDuplicateContacts: async (req, res) => {
    try {
      const userId = req.workspaceOwner;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      console.log(`[Cleanup] Starting duplicate cleanup for user ${userId}`);

      // Find all saved contacts for this user
      const allContacts = await SavedContacts.find({ userId }).lean();
      console.log(`[Cleanup] Found ${allContacts.length} total contacts`);

      // Group by contactId
      const groupedByContactId = {};
      allContacts.forEach(contact => {
        const contactId = String(contact.contactId);
        if (!groupedByContactId[contactId]) {
          groupedByContactId[contactId] = [];
        }
        groupedByContactId[contactId].push(contact);
      });

      // Find duplicates (contactIds with more than 1 entry)
      const duplicates = Object.entries(groupedByContactId).filter(([_, items]) => items.length > 1);
      console.log(`[Cleanup] Found ${duplicates.length} duplicate contactIds`);

      if (duplicates.length === 0) {
        return res.status(200).json({
          message: "No duplicates found",
          totalContacts: allContacts.length,
          duplicateGroups: 0,
          merged: 0,
          deleted: 0,
        });
      }

      let deletedCount = 0;
      let mergedCount = 0;

      for (const [contactId, items] of duplicates) {
        console.log(`[Cleanup] Processing ${contactId}: ${items.length} duplicates`);

        // Keep the oldest one (by createdAt), or first if no date
        items.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
        const keep = items[0];
        const remove = items.slice(1);

        console.log(`[Cleanup] Keeping: ${keep._id}, Deleting ${remove.length} duplicates`);

        // Merge all listIds from all items (including the one we keep)
        const allListIds = items.flatMap(item => item.listIds || []);
        const uniqueListIds = [...new Set(allListIds.map(String))];
        console.log(`[Cleanup] Merged listIds: ${uniqueListIds.length} unique lists`);

        // Update the kept record with merged listIds
        const updateResult = await SavedContacts.updateOne(
          { _id: keep._id },
          { $set: { listIds: uniqueListIds } }
        );
        console.log(`[Cleanup] Updated keep record: ${updateResult.modifiedCount} modified`);

        // Delete the duplicates - use String comparison for _id
        const idsToDelete = remove.map(item => String(item._id));
        console.log(`[Cleanup] Deleting IDs:`, idsToDelete);

        if (idsToDelete.length > 0) {
          const result = await SavedContacts.deleteMany({
            userId,
            _id: { $in: idsToDelete.map(id => new mongoose.Types.ObjectId(id)) }
          });
          console.log(`[Cleanup] Deleted from SavedContacts: ${result.deletedCount}`);
          deletedCount += result.deletedCount;
        }

        mergedCount++;
      }

      console.log(`[Cleanup] Merged ${mergedCount} contacts, deleted ${deletedCount} duplicates`);

      res.status(200).json({
        message: "Duplicate contacts cleaned up successfully",
        totalContacts: allContacts.length,
        duplicateGroups: duplicates.length,
        merged: mergedCount,
        deleted: deletedCount,
      });
    } catch (error) {
      console.error("[Cleanup Controller] Error:", error);
      res.status(500).json({ error: "Failed to cleanup duplicates" });
    }
  }
};

module.exports = savedController;

// function to save or fetch list
async function createOrFetchLists(userId, listNames, type = "contacts") {
  // Fetch existing lists that match the list names for the given user
  const existingLists = await List.find({ userId, name: { $in: listNames }, type });

  // Get the names of the existing lists
  const existingListNames = existingLists.map((list) => list.name);

  // Filter out new list names that don't exist yet
  const newLists = listNames
    .filter((name) => !existingListNames.includes(name))
    .map((name) => ({
      userId,
      name,
      slug: name.toLowerCase().replace(/\s+/g, "-"),
      type,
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
