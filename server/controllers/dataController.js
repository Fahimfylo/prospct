const Transaction = require('../models/Transaction');
const Subscription = require('../models/Subscription');
const Plan = require('../models/Plans');

// Controller for transaction and subscription statistics
const dataController = {
  // Function to get total completed transactions and their total amount
  getTotalCompletedTransactions: async (req, res) => {
    try {
      const completedTransactions = await Transaction.aggregate([
        { $match: { status: 'COMPLETED' } }, // Filter only completed transactions
        { 
          $group: {
            _id: null, 
            totalCount: { $sum: 1 }, // Count of transactions
            totalAmount: { $sum: "$totalAmount" } // Sum of total amounts
          }
        }
      ]);
  
      // If no completed transactions are found, return 0 for both totalCount and totalAmount
      const totalCount = completedTransactions.length > 0 ? completedTransactions[0].totalCount : 0;
      const totalAmount = completedTransactions.length > 0 ? completedTransactions[0].totalAmount : 0;
  
      return res.status(200).json({
        totalCount,
        totalAmount
      });
    } catch (err) {
      console.error("Error fetching total completed transactions:", err);
      return res.status(500).json({ message: "Error fetching total completed transactions" });
    }
  },
  


  getSubscriptionStatistics: async (req, res) => {
    try {
      // Find all active subscriptions and populate the plan field to get the plan details
      const activeSubscriptions = await Subscription.find({ status: 'active' })
        .populate('plan') // Populate the plan field with plan details
        .exec();
  
      // Log the active subscriptions to check the result
      // console.log("Active Subscriptions:", activeSubscriptions);
  
      // Initialize counts for different plan types (default to 0)
      const subscriptionCounts = {
        free: 0,
        basic: 0,
        premium: 0,
        professional: 0,
        custom: 0,
      };
  
      // Process each active subscription and check the plan name
      activeSubscriptions.forEach(sub => {
        // Check if the plan exists before accessing the name
        if (sub.plan && sub.plan.name) {
  
          if (sub.plan.name.toLowerCase() === "free") {
            subscriptionCounts.free += 1;
          } else if (sub.plan.name.toLowerCase() === "basic") {
            subscriptionCounts.basic += 1;
          } else if (sub.plan.name.toLowerCase() === "premium") {
            subscriptionCounts.premium += 1;
          } else if (sub.plan.name.toLowerCase() === "professional") {
            subscriptionCounts.professional += 1;
          } else if (sub.plan.name.toLowerCase() === "custom") {
            subscriptionCounts.custom += 1;
          }
        } else {
          // If no plan is associated, log a warning
          // console.warn("Subscription with no plan:", sub._id);
        }
      });
  
  
      return res.status(200).json(subscriptionCounts);
    } catch (err) {
      console.error("Error fetching subscription statistics:", err);
      return res.status(500).json({ message: "Error fetching subscription statistics" });
    }
  },
  
  
  

  // Function to get total amount spent on each plan type (free, basic, premium, professional, custom)
  getPlanRevenueStatistics: async (req, res) => {
    try {
      const planRevenue = await Transaction.aggregate([
        { $match: { status: 'COMPLETED' } }, // Filter only completed transactions
        { $unwind: "$items" }, // Unwind the items array
        { $match: { "items.plan": { $exists: true } } }, // Filter for items with plans
        { 
          $group: {
            _id: "$items.plan.name", // Group by plan name
            totalAmount: { $sum: "$totalAmount" } // Sum the total amounts for each plan
          }
        }
      ]);
  
      // If no plan revenue data is found, return 0 for each plan type
      const revenueStats = {
        free: 0,
        basic: 0,
        premium: 0,
        professional: 0,
        custom: 0,
      };
  
      planRevenue.forEach(curr => {
        revenueStats[curr._id.toLowerCase()] = curr.totalAmount;
      });
  
      return res.status(200).json(revenueStats);
    } catch (err) {
      console.error("Error fetching plan revenue statistics:", err);
      return res.status(500).json({ message: "Error fetching plan revenue statistics" });
    }
  },
  
  
};

module.exports = dataController;
