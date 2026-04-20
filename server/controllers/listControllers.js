const List = require("../models/List");
const Folder = require("../models/Folder");

const listController = {
  addList: async (req, res) => {
    try {
      const { list } = req.body;
      if (!list || !list.name) {
        return res.status(400).json({ message: "List name is required" });
      }

      // Multi-tenant: scope lists to workspace owner
      const userId = req.workspaceOwner;
      const slug = list.name.replace(/\s+/g, "-").toLowerCase();

      // Ensure slug is unique per workspace
      const existingList = await List.findOne({ userId, slug });
      if (existingList) {
        return res.status(400).json({ message: "List already exists" });
      }

      const newList = new List({
        userId,
        name: list.name,
        slug,
        items: Array.isArray(list.items) ? list.items : [],
        folderId: list.folderId || null,
      });
      await newList.save();
      console.log("[listControllers.addList] created list", {
        userId,
        listName: list.name,
        listId: newList._id,
        slug,
      });
      res.status(200).json({ message: "List added successfully", list: newList });
    } catch (err) {
      res.status(500).json(err);
    }
  },

  addItemToList: async (req, res) => {
    try {
      const { listIds, itemIds } = req.body;
      if (!Array.isArray(listIds) || !Array.isArray(itemIds)) {
        return res.status(400).json({ message: "Invalid input data" });
      }

      for (const listId of listIds) {
        const list = await List.findById(listId);
        if (!list) {
          return res.status(404).json({ message: "List not found" });
        }

        list.items = [...new Set([...list.items, ...itemIds])];
        await list.save();
      }
      return res
        .status(200)
        .json({ message: "Items added to lists successfully" });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ message: "Internal server error" });
    }
  },

  // Get lists of a workspace (optionally filtered by folder)
  getListByUserId: async (req, res) => {
    // Multi-tenant: scope lists to workspace owner
    const userId = req.workspaceOwner;
    const { folderId } = req.query;

    try {
      const filter = { userId };
      if (folderId) {
        filter.folderId = folderId;
      }

      // Optimize: Only populate user and folder, skip items (not used in current system)
      // Use lean() for faster queries and less memory
      const lists = await List.find(filter)
        .select("name slug userId folderId items createdAt updatedAt")
        .populate("userId", "username firstName lastName email")
        .populate("folderId", "name")
        .lean();

      res.status(200).json(lists);
    } catch (err) {
      res.status(500).json(err);
    }
  },

  // Get all data needed for lists page in one call
  getListsPageData: async (req, res) => {
    const userId = req.workspaceOwner;
    const { folderId } = req.query;

    try {
      const SavedContacts = require("../models/SavedContacts");

      // Run all queries in parallel
      const [lists, allLists, folders] = await Promise.all([
        // Lists for current folder view
        List.find(folderId ? { userId, folderId } : { userId })
          .select("name slug userId folderId items createdAt updatedAt")
          .populate("userId", "username firstName lastName email")
          .populate("folderId", "name")
          .lean(),
        // All lists (for sidebar counts)
        List.find({ userId })
          .select("name folderId")
          .lean(),
        // All folders
        Folder.find({ userId })
          .select("name createdAt")
          .lean()
      ]);

      // Count contacts per list
      const listIds = allLists.map(list => list._id);
      const contactCounts = await SavedContacts.aggregate([
        { $match: { userId, listIds: { $in: listIds } } },
        { $unwind: "$listIds" },
        { $group: { _id: "$listIds", count: { $sum: 1 } } }
      ]);

      const countMap = new Map(contactCounts.map(c => [String(c._id), c.count]));

      // Add contact count to each list
      const listsWithCount = lists.map(list => ({
        ...list,
        contactCount: countMap.get(String(list._id)) || 0
      }));

      res.status(200).json({
        lists: listsWithCount,
        allLists,
        folders,
        totalCount: allLists.length
      });
    } catch (err) {
      console.error("Error fetching lists page data:", err);
      res.status(500).json({ error: "Failed to fetch data" });
    }
  },

  updateList: async (req, res) => {
    // Multi-tenant: scope to workspace owner
    const userId = req.workspaceOwner;
    const { id } = req.params;
    const { folderId } = req.body;

    try {
      const list = await List.findOne({ _id: id, userId });
      if (!list) {
        return res.status(404).json({ message: "List not found" });
      }

      // Allow unassigning folder by passing null/empty string
      list.folderId = folderId || null;
      await list.save();

      const populatedList = await List.findById(id)
        .populate("userId", "username firstName lastName email")
        .populate("folderId", "name");

      return res.status(200).json({ message: "List updated", list: populatedList });
    } catch (error) {
      console.error("Error updating list:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  },

  deleteList: async (req, res) => {
    // Multi-tenant: scope to workspace owner
    const userId = req.workspaceOwner;
    const { id } = req.params;

    try {
      const list = await List.findOne({ _id: id, userId });
      if (!list) {
        return res.status(404).json({ message: "List not found" });
      }

      // Find contacts that belong to this list
      const SavedContacts = require("../models/SavedContacts");
      const SavedItem = require("../models/SavedItem");

      // Find contacts where this list is in their listIds
      const contactsInList = await SavedContacts.find({
        userId,
        listIds: id,
      });

      // For each contact:
      // - If it ONLY belongs to this list, delete the contact entirely
      // - If it belongs to multiple lists, just remove this list from listIds
      const contactsToDelete = [];
      const contactsToUpdate = [];

      for (const contact of contactsInList) {
        if (contact.listIds.length <= 1) {
          // Only this list - delete contact
          contactsToDelete.push(contact.contactId);
        } else {
          // Multiple lists - just remove this list from listIds
          contactsToUpdate.push(contact._id);
        }
      }

      // Delete contacts that only belong to this list
      if (contactsToDelete.length > 0) {
        await SavedContacts.deleteMany({
          userId,
          contactId: { $in: contactsToDelete },
        });
        await SavedItem.deleteMany({
          userId,
          contactId: { $in: contactsToDelete },
        });
      }

      // Remove list from listIds for contacts in multiple lists
      if (contactsToUpdate.length > 0) {
        await SavedContacts.updateMany(
          { _id: { $in: contactsToUpdate } },
          { $pull: { listIds: id } }
        );
        await SavedItem.updateMany(
          { _id: { $in: contactsToUpdate } },
          { $pull: { listIds: id } }
        );
      }

      // Delete the list
      await list.deleteOne();

      return res.status(200).json({
        message: "List deleted",
        contactsDeleted: contactsToDelete.length,
        contactsUpdated: contactsToUpdate.length,
      });
    } catch (error) {
      console.error("Error deleting list:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  },
};

module.exports = listController;
