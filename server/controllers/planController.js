const Plans = require("../models/Plans");
const User = require("../models/User");
const Subscription = require("../models/Subscription");
const AddOn = require("../models/AddOn");

const planControllers = {
  getPlans: async (req, res) => {
    try {
      let { page = 1, limit = 10 } = req.query;

      // Parse pagination values
      page = parseInt(page, 10);
      limit = parseInt(limit, 10);

      if (isNaN(page) || page <= 0 || isNaN(limit) || limit <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid pagination values.",
        });
      }

      const skip = (page - 1) * limit;

      // Fetch plans
      const plans = await Plans.find().skip(skip).limit(limit).exec();

      // Count total number of plans
      const totalCount = await Plans.countDocuments();

      res.status(200).json({
        success: true,
        plans,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
      });
    } catch (error) {
      console.error("Error fetching plans:", error);
      res.status(500).json({
        success: false,
        message: "Error fetching plans.",
        error: error.message,
      });
    }
  },

  getOfficialPlans: async (req, res) => {
    try {
      // Fetch only plans with type 'official'
      const plans = await Plans.find({ type: "official" }).exec();

      res.status(200).json({
        success: true,
        plans,
      });
    } catch (error) {
      console.error("Error fetching plans:", error);
      res.status(500).json({
        success: false,
        message: "Error fetching plans.",
        error: error.message,
      });
    }
  },

  getPlanById: async (req, res) => {
    try {
      const id = req.params;
      const plan = await Plans.findById(id);
      res.status(200).json(plan);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  upgradePlan: async (req, res) => {
    try {
      const { isAnnually, additionalCredits, totalAmount, selectedPlan } =
        req.body;
      const userId = req.user.userId;

      // Fetch the user
      const user = await User.findById(userId);
      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: "User not found" });
      }

      // Update user's credits only if additional credits are purchased and no plan is selected
      if (!selectedPlan && additionalCredits) {
        // Save additional email verification credits as an addon
        const addon = new AddOn({
          userId: userId,
          type: "emailVerificationCredits",
          quantity: additionalCredits,
          price: totalAmount, // Price for additional credits
        });
        await addon.save();

        // Update user's current verification credits with additional ones
        user.credits.verificationCredits.max += additionalCredits;
        user.credits.verificationCredits.current += additionalCredits;

        // Save the updated user credits
        await user.save();

        return res.json({
          success: true,
          message: "Additional email verification credits added successfully",
          credits: user.credits,
        });
      }

      // If a plan is selected, proceed with plan upgrade and add credits as well
      if (selectedPlan) {
        // Fetch the new plan
        const newPlan = await Plans.findById(selectedPlan._id);
        if (!newPlan) {
          return res
            .status(404)
            .json({ success: false, message: "Plan not found" });
        }

        // Get the user’s existing subscription (if any)
        let currentSubscription = await Subscription.findOne({
          user: userId,
          status: "active",
        });

        // Expire the current subscription if it exists
        if (currentSubscription) {
          currentSubscription.status = "expired";
          await currentSubscription.save();
        }

        // Calculate subscription end date
        const startDate = new Date();
        const endDate = new Date(startDate);
        if (isAnnually) {
          endDate.setFullYear(endDate.getFullYear() + 1);
        } else {
          endDate.setMonth(endDate.getMonth() + 1);
        }

        // Create a new subscription with the selected plan
        const newSubscription = new Subscription({
          user: userId,
          plan: selectedPlan._id,
          startDate,
          endDate,
        });

        // Save the new subscription to the database
        const subscription = await newSubscription.save();

        // Update user's plan and credits (including additional credits)
        const updatedCredits = {
          emailCredits: {
            max:
              user.credits.emailCredits.max +
              (newPlan.features.emailCredits.max || 0),
            current:
              user.credits.emailCredits.current +
              (newPlan.features.emailCredits.max || 0),
          },
          phoneCredits: {
            max:
              user.credits.phoneCredits.max +
              (newPlan.features.phoneCredits.max || 0),
            current:
              user.credits.phoneCredits.current +
              (newPlan.features.phoneCredits.max || 0),
          },
          verificationCredits: {
            max:
              user.credits.verificationCredits.max +
              (newPlan.features.verificationCredits.max || 0) +
              (additionalCredits || 0), // Add any additional credits to max
            current:
              user.credits.verificationCredits.current +
              (newPlan.features.verificationCredits.max || 0) +
              (additionalCredits || 0), // Add any additional credits to current
          },
        };

        // Save updated plan and credits
        await User.findByIdAndUpdate(userId, {
          plan: selectedPlan._id,
          credits: updatedCredits,
        });

        return res.json({
          success: true,
          message: "Plan upgraded successfully",
          subscription: {
            startDate: subscription.startDate,
            endDate: subscription.endDate,
            status: subscription.status,
          },
        });
      }

      // If neither plan nor additional credits were provided
      return res.status(400).json({
        success: false,
        message: "No plan selected or credits purchased",
      });
    } catch (error) {
      console.error("Error upgrading plan:", error);
      res.status(500).json({
        success: false,
        message: "An error occurred while upgrading the plan",
      });
    }
  },

  initializeFreePlanSubscription: async (req, res) => {
    try {
      const { userId } = req.user; // assuming userId is available in the request from middleware or token
      const user = await User.findById(userId);

      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: "User not found" });
      }

      // Free plan details (static as per the provided data)
      const freePlan = {
        _id: "66fbd79299399c32a527b59f",
        name: "Free",
        description: "Free Plan",
        pricing: {
          duration: "lifetime",
        },
        features: {
          emailCredits: {
            max: 100,
          },
          phoneCredits: {
            max: 30,
          },
          verificationCredits: {
            max: 50,
          },
        },
        status: "active",
      };

      // Set the user's credits based on the free plan
      user.credits = {
        emailCredits: {
          current: freePlan.features.emailCredits.max,
          max: freePlan.features.emailCredits.max,
        },
        phoneCredits: {
          current: freePlan.features.phoneCredits.max,
          max: freePlan.features.phoneCredits.max,
        },
        verificationCredits: {
          current: freePlan.features.verificationCredits.max,
          max: freePlan.features.verificationCredits.max,
        },
      };

      // Create a subscription for the user with the free plan
      const startDate = new Date();
      const endDate = new Date(startDate); // Free plan duration is "lifetime", so we don't set an end date
      endDate.setFullYear(endDate.getFullYear() + 100); // Arbitrary long duration to simulate a lifetime plan

      const newSubscription = new Subscription({
        user: userId,
        plan: freePlan._id,
        startDate,
        endDate,
        status: "active",
        billingCycle: "lifetime", // "lifetime" since it's a free plan
      });

      // Save the new subscription
      const subscription = await newSubscription.save();

      // Update the user to associate with the free plan
      user.plan = freePlan._id; // Assign free plan to the user
      await user.save();

      return res.json({
        success: true,
        message: "User successfully subscribed to the Free Plan",
        subscription: {
          startDate: subscription.startDate,
          endDate: subscription.endDate,
          status: subscription.status,
        },
        user: {
          id: user._id,
          plan: freePlan.name,
          credits: user.credits,
        },
      });
    } catch (error) {
      console.error("Error initializing free plan subscription:", error);
      return res.status(500).json({
        success: false,
        message:
          "An error occurred while initializing the free plan subscription",
      });
    }
  },

  addPlan: async (req, res) => {
    try {
      const {
        name,
        description,
        pricing,
        features,
        status,
        type,
        userId,
        recommended,
        duration,
      } = req.body;

      // Validate required fields
      if (!name || !pricing || !features || !status) {
        return res.status(400).json({
          success: false,
          message:
            "Missing required fields: name, pricing, features, or status",
        });
      }

      // Create a new plan object
      const newPlan = new Plans({
        name,
        description,
        pricing,
        features,
        status,
        type,
        userId,
        recommended,
        duration,
      });

      // Save the new plan to the database
      const savedPlan = await newPlan.save();

      res.status(201).json({
        success: true,
        message: "Plan added successfully",
        plan: savedPlan,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error adding plan",
        error: error.message,
      });
    }
  },

  updatePlan: async (req, res) => {
    try {
      const { id } = req.params;
      const {
        name,
        description,
        pricing,
        features,
        status,
        type,
        userId,
        recommended,
        duration,
      } = req.body;

      console.log("Received request body:", req.body);

      // Validate required fields
      if (!pricing || !features || !status) {
        return res.status(400).json({
          success: false,
          message: "Missing required fields: pricing, features, or status",
        });
      }

      // Update the plan by ID
      const updatedPlan = await Plans.findByIdAndUpdate(
        id,
        {
          name,
          description,
          pricing,
          features,
          status,
          type,
          userId,
          recommended,
          duration,
        },
        { new: true }, // Return the updated document
      );

      if (!updatedPlan) {
        return res.status(404).json({
          success: false,
          message: "Plan not found",
        });
      }

      res.status(200).json({
        success: true,
        message: "Plan updated successfully",
        plan: updatedPlan,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error updating plan",
        error: error.message,
      });
    }
  },

  // Search plans with a query
  searchPlans: async (req, res) => {
    try {
      const query = req.query;

      // Find plans based on query parameters
      const plans = await Plans.find(query);
      if (plans.length === 0) {
        return res
          .status(404)
          .json({
            success: false,
            message: "No plans found matching the query",
          });
      }

      res.status(200).json({ success: true, data: plans });
    } catch (error) {
      res
        .status(500)
        .json({
          success: false,
          message: "Error searching plans",
          error: error.message,
        });
    }
  },

  // Delete a plan by ID
  deletePlan: async (req, res) => {
    try {
      const { id } = req.params;

      // Delete the plan
      const deletedPlan = await Plans.findByIdAndDelete(id);
      if (!deletedPlan) {
        return res
          .status(404)
          .json({ success: false, message: "Plan not found" });
      }

      res
        .status(200)
        .json({
          success: true,
          message: "Plan deleted successfully",
          plan: deletedPlan,
        });
    } catch (error) {
      res
        .status(500)
        .json({
          success: false,
          message: "Error deleting plan",
          error: error.message,
        });
    }
  },
};

module.exports = planControllers;
