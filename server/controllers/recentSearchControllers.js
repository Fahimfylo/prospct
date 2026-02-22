const mongoose = require("mongoose");
const RecentSearch = require("../models/RecentSearch");

// Called from MAIN search controller after successful search
exports.saveRecentSearch = async (userId, filters, excludedFilters) => {
  try {
    if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
      console.log("Invalid filters format");
      return;
    }

    if (Object.keys(filters).length === 0) return;

    await RecentSearch.deleteOne({
      userId,
      "searchParams.filters": filters,
      "searchParams.excludedFilters": excludedFilters,
    });

    await RecentSearch.create({
      userId,
      searchParams: { filters, excludedFilters },
    });
    const searches = await RecentSearch.find({ userId })
      .sort({ createdAt: -1 })
      .select("_id");

    if (searches.length > 50) {
      const extraIds = searches.slice(50).map((s) => s._id);
      await RecentSearch.deleteMany({ _id: { $in: extraIds } });
    }
  } catch (err) {
    console.error("Recent search save error:", err);
  }
};

// Fetch recent searches for UI
exports.getRecentSearches = async (req, res) => {
  try {
    const searches = await RecentSearch.find({ userId: req.user.userId })
      .sort({ createdAt: -1 })
      .limit(8);

    res.json(searches);
  } catch (error) {
    console.error("Get recent searches error:", error);
    res.status(500).json({ message: "Failed to fetch recent searches" });
  }
};
