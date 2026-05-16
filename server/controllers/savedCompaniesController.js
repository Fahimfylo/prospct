const mongoose = require("mongoose");
const SavedCompanies = require("../models/SavedCompanies");
const Contacts_V5 = require("../models/Contacts");
const User = require("../models/User");
const List = require("../models/List");
const redisClient = require("../redisClient");

const savedCompaniesController = {
  // Save or update companies for a user
  addSavedCompanies: async (req, res) => {
    console.log("[addSavedCompanies] === REQUEST RECEIVED ===");
    console.log("[addSavedCompanies] Request body:", JSON.stringify(req.body, null, 2));
    console.log("[addSavedCompanies] Request headers:", req.headers);
    
    const { savedItems, listNames = [] } = req.body;
    // Multi-tenant: saved items belong to workspace owner
    const userId = req.workspaceOwner;

    console.log(`[addSavedCompanies] User: ${userId}, received ${Array.isArray(savedItems) ? savedItems.length : 1} companies to save`);
    console.log(`[addSavedCompanies] SavedItems:`, savedItems);
    console.log(`[addSavedCompanies] ListNames:`, listNames);

    if (!userId || !savedItems) {
      console.log("[addSavedCompanies] MISSING USER ID OR SAVED ITEMS");
      return res
        .status(400)
        .json({ error: "User ID and saved items are required" });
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
        const lists = await createOrFetchLists(userId, listNames, "companies");
        listIds = lists.map((list) => list._id);
        console.log(`[addSavedCompanies] Lists created/fetched: ${lists.length}, listIds: ${listIds.map(id => String(id)).join(", ")}`);
      }

      // Step 2: Prepare bulk operations from frontend items directly
      console.log(`[addSavedCompanies] itemsToSave count: ${itemsToSave.length}`);
      if (itemsToSave.length > 0) {
        console.log(`[addSavedCompanies] First item keys: ${Object.keys(itemsToSave[0]).join(", ")}`);
      }

      const bulkOps = itemsToSave.map((item) => {
        const companyId = item && typeof item === "object"
          ? (item.companyId || item._id)
          : String(item);

        // Build companyData from whatever the frontend sent
        const source = item._source || item.companyData?._source || item.companyData || item;
        const companyData = { _id: companyId, _source: source };

        return {
          updateOne: {
            filter: { userId, companyId },
            update: {
              $setOnInsert: {
                userId,
                companyId,
                companyData,
              },
              $addToSet: { listIds: { $each: listIds } },
            },
            upsert: true,
          },
        };
      });

      console.log(`[addSavedCompanies] Prepared ${bulkOps.length} bulk operations`);

      // Step 5: Execute bulk operation on SavedCompanies
      console.log(`[addSavedCompanies] About to execute bulkWrite...`);
      const result = await SavedCompanies.bulkWrite(bulkOps);
      console.log(`[addSavedCompanies] bulkWrite result: upserted=${result.upsertedCount}, modified=${result.modifiedCount}, matched=${result.matchedCount}`);

      // Step 6: Automatically remove duplicates by companyId
      const duplicates = await SavedCompanies.aggregate([
        { $match: { userId } },
        { $group: { _id: "$companyId", count: { $sum: 1 }, docs: { $push: "$_id" } } },
        { $match: { count: { $gt: 1 } } }
      ]);

      if (duplicates.length > 0) {
        console.log(`[addSavedCompanies] Found ${duplicates.length} duplicate companyIds, cleaning up...`);
        for (const dup of duplicates) {
          // Keep first one, delete the rest
          const [keep, ...remove] = dup.docs;
          await SavedCompanies.deleteMany({ _id: { $in: remove } });
          console.log(`[addSavedCompanies] Deleted ${remove.length} duplicates for companyId: ${dup._id}`);
        }
      }

      // Clear Redis cache
      try {
        const pattern = `companies:v2:${userId}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys && keys.length > 0) {
          await redisClient.del(keys);
        }
      } catch (cacheError) {
        console.error("Failed to clear companies cache after saving items:", cacheError);
      }

      console.log(`[addSavedCompanies] Responding with success: inserted=${result.upsertedCount}, modified=${result.modifiedCount}`);
      res.status(200).json({
        message: "Companies saved successfully",
        inserted: result.upsertedCount,
        modified: result.modifiedCount,
      });
    } catch (error) {
      console.log("Error saving companies:", error.message, error.stack);
      res.status(500).json({ error: error.message || "Failed to save companies", details: error.message });
    }
  },

  // Get saved companies for a user
  getSavedCompaniesList: async (req, res) => {
    try {
      // Multi-tenant: saved items belong to workspace owner
      const userId = req.workspaceOwner;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      // Fetch all saved companies for user
      const savedCompanies = await SavedCompanies.find({ userId })
        .select("companyId companyData userId listIds createdAt updatedAt")
        .lean();

      const totalSavedCompanies = savedCompanies.length;

      res.status(200).json({
        data: savedCompanies,
        totalSavedCompanies,
      });
    } catch (error) {
      console.log("Error getting saved companies:", error);
      res.status(500).json({ error: "Failed to get saved companies" });
    }
  },

  // Delete saved companies for a user
  deleteSavedCompanies: async (req, res) => {
    try {
      const userId = req.workspaceOwner;
      const { companyIds } = req.body;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      if (!companyIds || companyIds.length === 0) {
        return res.status(400).json({ error: "Company IDs are required" });
      }

      console.log("[Delete Companies Controller] Deleting SavedCompanies documents by companyId:", companyIds);

      // Delete from SavedCompanies by companyId (Elasticsearch ID)
      const savedCompaniesResult = await SavedCompanies.deleteMany({
        userId,
        companyId: { $in: companyIds },
      });

      console.log("[Delete Companies Controller] Deleted from SavedCompanies:", savedCompaniesResult.deletedCount);

      // Clear Redis cache (non-critical, don't fail if this fails)
      try {
        const pattern = `companies:v2:${userId}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys && keys.length > 0) await redisClient.del(keys);
      } catch (cacheError) {
        console.error("[Delete Companies Controller] Failed to clear Redis cache:", cacheError);
        // Continue anyway - cache clearing is non-critical
      }

      res.status(200).json({
        message: "Saved companies removed successfully",
        deleted: savedCompaniesResult.deletedCount,
      });
    } catch (error) {
      console.error("[Delete Companies Controller] Error:", error);
      res.status(500).json({ error: "Failed to delete saved companies" });
    }
  },

  // Delete ALL saved companies for a user
  deleteAllSavedCompanies: async (req, res) => {
    try {
      const userId = req.workspaceOwner;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      // Delete all saved companies for this user from SavedCompanies only
      const savedCompaniesResult = await SavedCompanies.deleteMany({ userId });

      // Clear Redis cache (non-critical, don't fail if this fails)
      try {
        const pattern = `companies:v2:${userId}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys && keys.length > 0) await redisClient.del(keys);
      } catch (cacheError) {
        console.error("[DeleteAll Companies] Failed to clear Redis cache:", cacheError);
        // Continue anyway - cache clearing is non-critical
      }

      console.log(`[DeleteAll Companies] Deleted ${savedCompaniesResult.deletedCount} from SavedCompanies`);

      res.status(200).json({
        message: "All saved companies removed successfully",
        deleted: savedCompaniesResult.deletedCount,
      });
    } catch (error) {
      console.error("[DeleteAll Companies Controller] Error:", error);
      res.status(500).json({ error: "Failed to delete all saved companies" });
    }
  },

  // Clean up duplicate companies for a user
  cleanupDuplicateCompanies: async (req, res) => {
    try {
      const userId = req.workspaceOwner;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      console.log(`[Cleanup Companies] Starting duplicate cleanup for user ${userId}`);

      // Find all saved companies for this user
      const allCompanies = await SavedCompanies.find({ userId }).lean();
      console.log(`[Cleanup Companies] Found ${allCompanies.length} total companies`);

      // Group by companyId
      const groupedByCompanyId = {};
      allCompanies.forEach(company => {
        const companyId = String(company.companyId);
        if (!groupedByCompanyId[companyId]) {
          groupedByCompanyId[companyId] = [];
        }
        groupedByCompanyId[companyId].push(company);
      });

      // Find duplicates (companyIds with more than 1 entry)
      const duplicates = Object.entries(groupedByCompanyId).filter(([_, items]) => items.length > 1);
      console.log(`[Cleanup Companies] Found ${duplicates.length} duplicate companyIds`);

      if (duplicates.length === 0) {
        return res.status(200).json({
          message: "No duplicates found",
          totalCompanies: allCompanies.length,
          duplicateGroups: 0,
          merged: 0,
          deleted: 0,
        });
      }

      let deletedCount = 0;
      let mergedCount = 0;

      for (const [companyId, items] of duplicates) {
        console.log(`[Cleanup Companies] Processing ${companyId}: ${items.length} duplicates`);

        // Keep oldest one (by createdAt), or first if no date
        items.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
        const keep = items[0];
        const remove = items.slice(1);

        console.log(`[Cleanup Companies] Keeping: ${keep._id}, Deleting ${remove.length} duplicates`);

        // Merge all listIds from all items (including one we keep)
        const allListIds = items.flatMap(item => item.listIds || []);
        const uniqueListIds = [...new Set(allListIds.map(String))];
        console.log(`[Cleanup Companies] Merged listIds: ${uniqueListIds.length} unique lists`);

        // Update kept record with merged listIds
        const updateResult = await SavedCompanies.updateOne(
          { _id: keep._id },
          { $set: { listIds: uniqueListIds } }
        );
        console.log(`[Cleanup Companies] Updated keep record: ${updateResult.modifiedCount} modified`);

        // Delete duplicates - use String comparison for _id
        const idsToDelete = remove.map(item => String(item._id));
        console.log(`[Cleanup Companies] Deleting IDs:`, idsToDelete);

        if (idsToDelete.length > 0) {
          const result = await SavedCompanies.deleteMany({
            userId,
            _id: { $in: idsToDelete.map(id => new mongoose.Types.ObjectId(id)) }
          });
          console.log(`[Cleanup Companies] Deleted from SavedCompanies: ${result.deletedCount}`);
          deletedCount += result.deletedCount;
        }

        mergedCount++;
      }

      console.log(`[Cleanup Companies] Merged ${mergedCount} companies, deleted ${deletedCount} duplicates`);

      res.status(200).json({
        message: "Duplicate companies cleaned up successfully",
        totalCompanies: allCompanies.length,
        duplicateGroups: duplicates.length,
        merged: mergedCount,
        deleted: deletedCount,
      });
    } catch (error) {
      console.error("[Cleanup Companies Controller] Error:", error);
      res.status(500).json({ error: "Failed to cleanup duplicates" });
    }
  }
};

module.exports = savedCompaniesController;

// function to save or fetch list
async function createOrFetchLists(userId, listNames, type = "contacts") {
  console.log(`[createOrFetchLists] Looking for lists: userId=${userId}, names=${listNames.join(", ")}, type=${type}`);

  // Fetch existing lists that match list names for given user
  const existingLists = await List.find({ userId, name: { $in: listNames }, type });
  console.log(`[createOrFetchLists] Found ${existingLists.length} existing lists of type "${type}": ${existingLists.map(l => l.name).join(", ")}`);

  // Get names of existing lists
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

  // Insert new lists into database
  let insertedLists = [];
  if (newLists.length > 0) {
    console.log(`[createOrFetchLists] Creating ${newLists.length} new lists: ${newLists.map(l => l.name).join(", ")}`);
    insertedLists = await List.insertMany(newLists);
    console.log(`[createOrFetchLists] Created ${insertedLists.length} lists`);
  }

  // Combine existing and newly created lists
  const allLists = [...existingLists, ...insertedLists];
  console.log(`[createOrFetchLists] Returning ${allLists.length} lists total`);

  // Return both existing and newly created lists
  return allLists;
}
