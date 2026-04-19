const List = require("../models/List");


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

      // Populate user, folder, and items (contacts) so the client can display all data
      const lists = await List.find(filter)
        .populate("userId", "username firstName lastName email")
        .populate("folderId", "name")
        .populate({
          path: "items",
          populate: {
            path: "contactId",
            model: "Contacts_v5"
          }
        });

      res.status(200).json(lists);
    } catch (err) {
      res.status(500).json(err);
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

      // Mongoose 6+ no longer exposes `remove()` on documents by default.
      // Use deleteOne() for compatibility.
      await list.deleteOne();
      return res.status(200).json({ message: "List deleted" });
    } catch (error) {
      console.error("Error deleting list:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  },
};

module.exports = listController;
