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
    const { savedItems, listNames = [], filters } = req.body;
    const userId = req.workspaceOwner;

    if (!userId) {
      return res.status(400).json({ error: "User ID is required" });
    }

    try {
      // Step 1: Resolve lists (shared by both paths)
      let listIds = [];
      if (listNames.length > 0) {
        const lists = await createOrFetchLists(userId, listNames, "contacts");
        listIds = lists.map((list) => list._id);
      }

      // ── BATCH PATH: filters provided (selectAllMode) ────────────
      if (filters && Object.keys(filters).length > 0) {
        const { buildMongoQuery } = require("../services/searchService");
        const { fieldConfig } = require("../utils/searchQueryBuilder");

        const searchFilterKeys = Object.keys(fieldConfig);
        const cleanFilters = {};
        Object.entries(filters).forEach(([key, value]) => {
          if (searchFilterKeys.includes(key)) cleanFilters[key] = value;
        });

        const query = buildMongoQuery(cleanFilters, "total", null, [], {});
        const cursor = Contacts_V5.find(query).batchSize(5000).lean().cursor();

        const BATCH_SIZE = 5000;
        let totalInserted = 0;
        let totalModified = 0;
        let docBatch = [];

        for await (const doc of cursor) {
          docBatch.push(doc);
          if (docBatch.length >= BATCH_SIZE) {
            const r = await SavedContacts.bulkWrite(
              docBatch.map(d => ({
                updateOne: {
                  filter: { userId, contactId: String(d._id) },
                  update: {
                    $setOnInsert: { userId, contactId: String(d._id), contactData: d },
                    $addToSet: { listIds: { $each: listIds } },
                  },
                  upsert: true,
                },
              })),
              { ordered: false }
            );
            totalInserted += r.upsertedCount || 0;
            totalModified += r.modifiedCount || 0;
            docBatch = [];
          }
        }

        if (docBatch.length > 0) {
          const r = await SavedContacts.bulkWrite(
            docBatch.map(d => ({
              updateOne: {
                filter: { userId, contactId: String(d._id) },
                update: {
                  $setOnInsert: { userId, contactId: String(d._id), contactData: d },
                  $addToSet: { listIds: { $each: listIds } },
                },
                upsert: true,
              },
            })),
            { ordered: false }
          );
          totalInserted += r.upsertedCount || 0;
          totalModified += r.modifiedCount || 0;
        }

        // Clear Redis caches
        try {
          const searchPattern = `search:v7:${userId}:*`;
          const searchKeys = await redisClient.keys(searchPattern);
          if (searchKeys && searchKeys.length > 0) await redisClient.del(searchKeys);
          const countPattern = `count:search:v7:${userId}:*`;
          const countKeys = await redisClient.keys(countPattern);
          if (countKeys && countKeys.length > 0) await redisClient.del(countKeys);
          await redisClient.del(`savedIds:${userId}`);
        } catch (cacheError) {
          console.error("[SAVED CONTROLLER] Cache clear error:", cacheError.message);
        }

        return res.status(200).json({
          message: "Items saved successfully",
          inserted: totalInserted,
          modified: totalModified,
          skipped: 0,
        });
      }

      // ── INDIVIDUAL PATH: savedItems provided ───────────────────
      if (!savedItems) {
        return res.status(400).json({ error: "Saved items are required" });
      }

      const itemsToSave = Array.isArray(savedItems) ? savedItems : [savedItems];
      if (itemsToSave.length === 0) {
        return res.status(400).json({ error: "No valid items to save" });
      }

      const contactIds = itemsToSave.map(item =>
        typeof item === "object" && item._id ? item._id : String(item)
      );

      // Query with both string and ObjectId to handle whatever _id type is in DB
      const searchIds = contactIds.flatMap(id => {
        const ids = [id];
        try { ids.push(new mongoose.Types.ObjectId(id)); } catch {}
        return ids;
      });
      const contactsData = await Contacts_V5.find({ _id: { $in: searchIds } }).lean();
      const contactsMap = new Map(contactsData.map(c => [String(c._id), c]));
      const skippedCount = contactIds.length - contactsData.length;

      const bulkOps = itemsToSave.map((item) => {
        const contactId = typeof item === "object" && item._id ? item._id : String(item);
        const contactData = contactsMap.get(contactId);
        if (!contactData) {
          console.warn(`[SAVED CONTROLLER] ⚠️ Contact not found: ${contactId}`);
          return null;
        }
        return {
          updateOne: {
            filter: { userId, contactId },
            update: {
              $setOnInsert: { userId, contactId, contactData },
              $addToSet: { listIds: { $each: listIds } },
            },
            upsert: true,
          },
        };
      }).filter(op => op !== null);

      const result = await SavedContacts.bulkWrite(bulkOps);

      const duplicates = await SavedContacts.aggregate([
        { $match: { userId } },
        { $group: { _id: "$contactId", count: { $sum: 1 }, docs: { $push: "$_id" } } },
        { $match: { count: { $gt: 1 } } }
      ]);

      if (duplicates.length > 0) {
        let removedCount = 0;
        for (const dup of duplicates) {
          const [, ...remove] = dup.docs;
          const delResult = await SavedContacts.deleteMany({ _id: { $in: remove } });
          removedCount += delResult.deletedCount;
        }
        console.log(`[SAVED CONTROLLER] 🧹 Duplicates removed: ${removedCount}`);
      }

      // Clear Redis caches
      try {
        const searchPattern = `search:v7:${userId}:*`;
        const searchKeys = await redisClient.keys(searchPattern);
        if (searchKeys && searchKeys.length > 0) await redisClient.del(searchKeys);
        const countPattern = `count:search:v7:${userId}:*`;
        const countKeys = await redisClient.keys(countPattern);
        if (countKeys && countKeys.length > 0) await redisClient.del(countKeys);
        await redisClient.del(`savedIds:${userId}`);
      } catch (cacheError) {
        console.error("[SAVED CONTROLLER] Cache clear error:", cacheError.message);
      }

      res.status(200).json({
        message: "Items saved successfully",
        inserted: result.upsertedCount,
        modified: result.modifiedCount,
        skipped: skippedCount,
      });
    } catch (error) {
      console.error("[SAVED CONTROLLER] ❌ Failed to save items:", {
        message: error.message,
        stack: error.stack?.split('\n').slice(0, 3).join('\n'),
      });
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

      // Backfill missing contactData from Contacts_V5 for items saved via
      // the batch/filters path (which may not have stored contactData).
      const missingIds = savedItems
        .filter(s => !s.contactData)
        .map(s => s.contactId)
        .filter(Boolean);

      if (missingIds.length > 0) {
        const bulkDocs = await Contacts_V5.find({ _id: { $in: missingIds } })
          .lean()
          .batchSize(5000);
        const docMap = new Map(bulkDocs.map(d => [String(d._id), d]));
        for (const item of savedItems) {
          if (!item.contactData && docMap.has(item.contactId)) {
            item.contactData = docMap.get(item.contactId);
          }
        }
      }

      const totalSavedItems = savedItems.length;

      res.status(200).json({
        data: savedItems,
        totalSavedItems,
      });
    } catch (error) {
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


      // Delete from SavedContacts by contactId (Elasticsearch ID)
      const savedContactsResult = await SavedContacts.deleteMany({
        userId,
        contactId: { $in: contactIds },
      });


      // Clear Redis caches (non-critical, don't fail if this fails)
      try {
        const searchPattern = `search:v7:${userId}:*`;
        const searchKeys = await redisClient.keys(searchPattern);
        if (searchKeys && searchKeys.length > 0) await redisClient.del(searchKeys);
        const countPattern = `count:search:v7:${userId}:*`;
        const countKeys = await redisClient.keys(countPattern);
        if (countKeys && countKeys.length > 0) await redisClient.del(countKeys);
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
        const searchPattern = `search:v7:${userId}:*`;
        const searchKeys = await redisClient.keys(searchPattern);
        if (searchKeys && searchKeys.length > 0) await redisClient.del(searchKeys);
        const countPattern = `count:search:v7:${userId}:*`;
        const countKeys = await redisClient.keys(countPattern);
        if (countKeys && countKeys.length > 0) await redisClient.del(countKeys);
        await redisClient.del(`savedIds:${userId}`);
      } catch (cacheError) {
        console.error("[DeleteAll] Failed to clear Redis cache:", cacheError);
        // Continue anyway - cache clearing is non-critical
      }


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


      // Find all saved contacts for this user
      const allContacts = await SavedContacts.find({ userId }).lean();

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

        // Keep the oldest one (by createdAt), or first if no date
        items.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
        const keep = items[0];
        const remove = items.slice(1);


        // Merge all listIds from all items (including the one we keep)
        const allListIds = items.flatMap(item => item.listIds || []);
        const uniqueListIds = [...new Set(allListIds.map(String))];

        // Update the kept record with merged listIds
        const updateResult = await SavedContacts.updateOne(
          { _id: keep._id },
          { $set: { listIds: uniqueListIds } }
        );

        // Delete the duplicates - use String comparison for _id
        const idsToDelete = remove.map(item => String(item._id));

        if (idsToDelete.length > 0) {
          const result = await SavedContacts.deleteMany({
            userId,
            _id: { $in: idsToDelete.map(id => new mongoose.Types.ObjectId(id)) }
          });
          deletedCount += result.deletedCount;
        }

        mergedCount++;
      }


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
