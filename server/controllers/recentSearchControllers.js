const RecentSearch = require("../models/RecentSearch");

// Called from MAIN search controller after successful search
exports.saveRecentSearch = async (userId, filters, excludedFilters) => {
  try {
    // remove duplicate
    await RecentSearch.deleteOne({
      userId,
      "searchParams.filters": filters,
      "searchParams.excludedFilters": excludedFilters,
    });

    // create fresh (goes to top)
    await RecentSearch.create({
      userId,
      searchParams: { filters, excludedFilters },
    });

    // keep only last 50
    const searches = await RecentSearch.find({ userId }).sort({
      createdAt: -1,
    });

    if (searches.length > 50) {
      const extraIds = searches.slice(50).map((s) => s._id);
      await RecentSearch.deleteMany({ _id: { $in: extraIds } });
    }
  } catch (err) {
    console.log("Recent search save error:", err);
  }
};

// For your UI
exports.getRecentSearches = async (req, res) => {
  try {
    const searches = await RecentSearch.find({ userId: req.user.userId })
      .sort({ createdAt: -1 })
      .limit(8);

    res.json(searches);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch recent searches" });
  }
};
