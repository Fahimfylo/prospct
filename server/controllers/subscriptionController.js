const Subscription = require("../models/Subscription");
const User = require("../models/User");
const Plan = require("../models/Plans");

const subscriptionController = {
  // Get all subscriptions with pagination
  getAllSubscriptions: async (req, res) => {
    try {
      const { page = 1, limit = 10 } = req.query;
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;

      if (pageNumber <= 0 || limitNumber <= 0) {
        return res.status(400).json({ success: false, message: "Invalid pagination values." });
      }

      const skip = (pageNumber - 1) * limitNumber;

      const subscriptions = await Subscription.find()
        .skip(skip)
        .limit(limitNumber)
        .populate("user", "email firstName lastName")
        .populate("plan", "name type totalAmount")
        .exec();

      const totalCount = await Subscription.countDocuments();

      res.status(200).json({
        success: true,
        subscriptions,
        totalCount,
        totalPages: Math.ceil(totalCount / limitNumber),
        currentPage: pageNumber,
      });
    } catch (error) {
      console.error("Error fetching subscriptions:", error);
      res.status(500).json({ success: false, message: "Error fetching subscriptions", error: error.message });
    }
  },

  // Get a single subscription by ID
  getSubscriptionById: async (req, res) => {
    const { subscriptionId } = req.params;

    try {
      const subscription = await Subscription.findById(subscriptionId)
        .populate("user", "email firstName lastName")
        .populate("plan", "name features")
        .exec();

      if (!subscription) {
        return res.status(404).json({ success: false, message: "Subscription not found" });
      }

      res.status(200).json({ success: true, subscription });
    } catch (error) {
      console.error("Error fetching subscription:", error);
      res.status(500).json({ success: false, message: "Error fetching subscription", error: error.message });
    }
  },

  // Add a new subscription
  addSubscription: async (req, res) => {
    const { userId, planId, startDate, endDate, status, billingCycle } = req.body;

    try {
      const user = await User.findById(userId);
      const plan = await Plan.findById(planId);

      if (!user) {
        return res.status(404).json({ success: false, message: "User not found" });
      }

      if (!plan) {
        return res.status(404).json({ success: false, message: "Plan not found" });
      }

      const newSubscription = new Subscription({
        user: userId,
        plan: planId,
        startDate: startDate || Date.now(),
        endDate,
        status: status || "active",
        billingCycle: billingCycle || "monthly",
      });

      const savedSubscription = await newSubscription.save();

      res.status(201).json({ success: true, message: "Subscription created successfully", subscription: savedSubscription });
    } catch (error) {
      console.error("Error creating subscription:", error);
      res.status(500).json({ success: false, message: "Error creating subscription", error: error.message });
    }
  },

  // Update a subscription by ID
  updateSubscription: async (req, res) => {
    const { subscriptionId } = req.params;
    const updates = req.body;

    try {
      const subscription = await Subscription.findById(subscriptionId);

      if (!subscription) {
        return res.status(404).json({ success: false, message: "Subscription not found" });
      }

      Object.keys(updates).forEach((key) => {
        subscription[key] = updates[key];
      });

      const updatedSubscription = await subscription.save();

      res.status(200).json({ success: true, message: "Subscription updated successfully", subscription: updatedSubscription });
    } catch (error) {
      console.error("Error updating subscription:", error);
      res.status(500).json({ success: false, message: "Error updating subscription", error: error.message });
    }
  },

  // Delete a subscription by ID
  deleteSubscription: async (req, res) => {
    const { subscriptionId } = req.params;

    try {
      const deletedSubscription = await Subscription.findByIdAndDelete(subscriptionId);

      if (!deletedSubscription) {
        return res.status(404).json({ success: false, message: "Subscription not found" });
      }

      res.status(200).json({ success: true, message: "Subscription deleted successfully", subscription: deletedSubscription });
    } catch (error) {
      console.error("Error deleting subscription:", error);
      res.status(500).json({ success: false, message: "Error deleting subscription", error: error.message });
    }
  },

  // Count total subscriptions
  countTotalSubscriptions: async (req, res) => {
    try {
      const totalSubscriptions = await Subscription.countDocuments();

      res.status(200).json({
        success: true,
        message: "Total subscriptions counted successfully",
        totalSubscriptions,
      });
    } catch (error) {
      console.error("Error counting subscriptions:", error);
      res.status(500).json({ success: false, message: "Error counting subscriptions", error: error.message });
    }
  },

  // Get subscriptions by user ID
  getSubscriptionsByUserId: async (req, res) => {
    const { userId } = req.params;

    try {
      const subscriptions = await Subscription.find({ user: userId })
        .populate("plan", "name features")
        .exec();

      if (!subscriptions || subscriptions.length === 0) {
        return res.status(404).json({ success: false, message: "No subscriptions found for the user" });
      }

      res.status(200).json({ success: true, subscriptions });
    } catch (error) {
      console.error("Error fetching subscriptions by user ID:", error);
      res.status(500).json({ success: false, message: "Error fetching subscriptions by user ID", error: error.message });
    }
  },


  // Delete all subscriptions
  deleteAllSubscriptions: async (req, res) => {
    try {
      const result = await Subscription.deleteMany({});
      res.status(200).json({ success: true, deletedCount: result.deletedCount });
    } catch (error) {
      console.error("Error deleting all subscriptions:", error);
      res.status(500).json({ success: false, message: "Error deleting all subscriptions", error: error.message });
    }
  },

  // Get subscriptions by search criteria
  getSubscriptionsBySearch: async (req, res) => {
    const { query } = req.query;

    if (!query || query.trim() === "") {
      return res.status(400).json({ success: false, message: "Search query is required." });
    }

    try {
      const searchRegex = new RegExp(query, "i"); // Case-insensitive regex

      const subscriptions = await Subscription.find({
        $or: [
          { "user.firstName": searchRegex },
          { "user.lastName": searchRegex },
          { "plan.name": searchRegex },
          { status: searchRegex },
        ],
      })
        .populate("user", "email firstName lastName")
        .populate("plan", "name features")
        .exec();

      if (!subscriptions || subscriptions.length === 0) {
        return res.status(404).json({ success: false, message: "No subscriptions found for the search query." });
      }

      res.status(200).json({ success: true, subscriptions });
    } catch (error) {
      console.error("Error fetching subscriptions by search query:", error);
      res.status(500).json({ success: false, message: "Error fetching subscriptions by search query", error: error.message });
    }
  }
};

module.exports = subscriptionController;
