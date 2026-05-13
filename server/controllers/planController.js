const Plans = require("../models/Plans");
const User = require("../models/User");
const Subscription = require("../models/Subscription");
const AddOn = require("../models/AddOn");

const planControllers = {
  /**
   * --------------------------------
   * GET ALL PLANS (PAGINATED)
   * --------------------------------
   */
  getPlans: async (req, res) => {
    try {
      let { page = 1, limit = 10 } = req.query;

      page = parseInt(page, 10);
      limit = parseInt(limit, 10);

      if (isNaN(page) || page <= 0 || isNaN(limit) || limit <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid pagination values.",
        });
      }

      const skip = (page - 1) * limit;

      const plans = await Plans.find()
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 });

      const totalCount = await Plans.countDocuments();

      res.status(200).json({
        success: true,
        plans,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error fetching plans.",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * GET ACTIVE OFFICIAL PLANS
   * --------------------------------
   */
  getOfficialPlans: async (req, res) => {
    try {
      const plans = await Plans.find({
        type: "official",
        status: "active",
      }).sort({ createdAt: 1 });

      res.status(200).json({ success: true, plans });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error fetching plans.",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * GET PLAN BY ID (FIXED)
   * --------------------------------
   */
  getPlanById: async (req, res) => {
    try {
      const { id } = req.params;

      const plan = await Plans.findById(id);
      if (!plan) {
        return res.status(404).json({
          success: false,
          message: "Plan not found",
        });
      }

      res.status(200).json({
        success: true,
        plan,
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        message: err.message,
      });
    }
  },

  /**
   * --------------------------------
   * UPGRADE PLAN / BUY ADDON
   * --------------------------------
   */
  upgradePlan: async (req, res) => {
    try {
      const { isAnnually, additionalCredits, totalAmount, selectedPlan } =
        req.body;

      const userId = req.user.userId;

      const user = await User.findById(userId);
      if (!user)
        return res.status(404).json({
          success: false,
          message: "User not found",
        });

      /**
       * ----------------------------
       * ADDON ONLY (NO PLAN CHANGE)
       * ----------------------------
       */
      if (!selectedPlan && additionalCredits) {
        const addon = await AddOn.create({
          userId,
          type: "emailVerificationCredits",
          quantity: additionalCredits,
          price: totalAmount,
        });

        user.credits.verificationCredits.max += additionalCredits;
        user.credits.verificationCredits.current += additionalCredits;

        await user.save();

        return res.json({
          success: true,
          message: "Additional credits added successfully",
          addon,
          credits: user.credits,
        });
      }

      /**
       * ----------------------------
       * PLAN UPGRADE
       * ----------------------------
       */
      if (selectedPlan) {
        const newPlan = await Plans.findById(selectedPlan._id);
        if (!newPlan)
          return res
            .status(404)
            .json({ success: false, message: "Plan not found" });

        // Expire current subscription
        await Subscription.updateMany(
          { user: userId, status: "active" },
          { status: "expired" },
        );

        const startDate = new Date();
        const endDate = new Date(startDate);

        if (isAnnually) {
          endDate.setFullYear(endDate.getFullYear() + 1);
        } else {
          endDate.setMonth(endDate.getMonth() + 1);
        }

        const subscription = await Subscription.create({
          user: userId,
          plan: newPlan._id,
          startDate,
          endDate,
          status: "active",
          billingCycle: isAnnually ? "yearly" : "monthly",
        });

        /**
         * 🔥 IMPORTANT FIX:
         * Replace credits instead of stacking them
         */
        user.credits = {
          emailCredits: {
            max: newPlan.features.emailCredits?.max || 0,
            current: newPlan.features.emailCredits?.max || 0,
          },
          phoneCredits: {
            max: newPlan.features.phoneCredits?.max || 0,
            current: newPlan.features.phoneCredits?.max || 0,
          },
          verificationCredits: {
            max:
              (newPlan.features.verificationCredits?.max || 0) +
              (additionalCredits || 0),
            current:
              (newPlan.features.verificationCredits?.max || 0) +
              (additionalCredits || 0),
          },
          exportCredits: {
            max: newPlan.features.exportCredits?.max || 0,
            current: newPlan.features.exportCredits?.max || 0,
          },
        };

        user.plan = newPlan._id;
        await user.save();

        return res.json({
          success: true,
          message: "Plan upgraded successfully",
          subscription,
        });
      }

      return res.status(400).json({
        success: false,
        message: "No plan selected or credits purchased",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error upgrading plan",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * INITIALIZE FREE PLAN (DYNAMIC)
   * --------------------------------
   */
  initializeFreePlanSubscription: async (req, res) => {
    try {
      const { userId } = req.user;

      const user = await User.findById(userId);
      if (!user)
        return res
          .status(404)
          .json({ success: false, message: "User not found" });

      const freePlan = await Plans.findOne({
        type: "free",
        status: "active",
      });

      if (!freePlan)
        return res.status(404).json({
          success: false,
          message: "Free plan not configured in database",
        });

      user.credits = {
        emailCredits: {
          max: freePlan.features.emailCredits?.max || 0,
          current: freePlan.features.emailCredits?.max || 0,
        },
        phoneCredits: {
          max: freePlan.features.phoneCredits?.max || 0,
          current: freePlan.features.phoneCredits?.max || 0,
        },
        verificationCredits: {
          max: freePlan.features.verificationCredits?.max || 0,
          current: freePlan.features.verificationCredits?.max || 0,
        },
        exportCredits: {
          max: freePlan.features.exportCredits?.max || 0,
          current: freePlan.features.exportCredits?.max || 0,
        },
      };

      const startDate = new Date();
      const endDate = new Date();
      endDate.setFullYear(endDate.getFullYear() + 100);

      const subscription = await Subscription.create({
        user: userId,
        plan: freePlan._id,
        startDate,
        endDate,
        status: "active",
        billingCycle: "lifetime",
      });

      user.plan = freePlan._id;
      await user.save();

      res.json({
        success: true,
        message: "Free plan activated successfully",
        subscription,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error initializing free plan",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * ADD PLAN
   * --------------------------------
   */
  addPlan: async (req, res) => {
    try {
      const {
        name,
        description,
        pricing,
        features,
        status,
        type,
        recommended,
        duration,
        maxUsers,
      } = req.body;

      if (!name || !pricing || !features) {
        return res.status(400).json({
          success: false,
          message: "Missing required fields",
        });
      }

      if (type === "official") {
        const officialCount = await Plans.countDocuments({
          type: "official",
        });

        if (officialCount >= 4) {
          return res.status(400).json({
            success: false,
            message: "Maximum 4 official plans allowed",
          });
        }
      }

      // Frontend now sends final discounted prices directly
      const pricingWithFinal = {
        monthly: {
          price: pricing.monthly.price,
          discount: pricing.monthly.discount,
          finalPrice: pricing.monthly.price, // Frontend sends final price as price field
        },
        yearly: {
          price: pricing.yearly.price,
          discount: pricing.yearly.discount,
          finalPrice: pricing.yearly.price, // Frontend sends final price as price field
        },
      };

      const newPlan = await Plans.create({
        name,
        description,
        pricing: pricingWithFinal,
        features: {
          ...features,
          customFeatures: features.customFeatures || [],
        },
        status: status || "active",
        type: type || "official",
        recommended: recommended || false,
        duration,
        maxUsers: maxUsers || 1,
      });

      res.status(201).json({
        success: true,
        message: "Plan added successfully",
        plan: newPlan,
      });
    } catch (error) {
      // Check for duplicate key error
      if (error.code === 11000 || error.message.includes('duplicate key')) {
        const planName = req.body.name || 'This plan';
        return res.status(400).json({
          success: false,
          message: `${planName} plan already exists`,
        });
      }
      res.status(500).json({
        success: false,
        message: "Error adding plan",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * UPDATE PLAN
   * --------------------------------
   */
  updatePlan: async (req, res) => {
    try {
      const { id } = req.params;

      // Frontend now sends final discounted prices directly
      let updateData = { ...req.body };
      if (req.body.pricing) {
        updateData.pricing = {
          monthly: {
            price: req.body.pricing.monthly?.price || 0,
            discount: req.body.pricing.monthly?.discount || 0,
            finalPrice: req.body.pricing.monthly?.price || 0, // Frontend sends final price as price field
          },
          yearly: {
            price: req.body.pricing.yearly?.price || 0,
            discount: req.body.pricing.yearly?.discount || 0,
            finalPrice: req.body.pricing.yearly?.price || 0, // Frontend sends final price as price field
          },
        };
      }

      const updatedPlan = await Plans.findByIdAndUpdate(id, updateData, {
        new: true,
      });

      if (!updatedPlan)
        return res
          .status(404)
          .json({ success: false, message: "Plan not found" });

      // Sync credits for all assigned users in one bulk operation
      const features = updatedPlan.features || {};
      const credits = {
        emailCredits: {
          current: features.emailCredits?.max || 0,
          max: features.emailCredits?.max || 0,
        },
        phoneCredits: {
          current: features.phoneCredits?.max || 0,
          max: features.phoneCredits?.max || 0,
        },
        verificationCredits: {
          current: features.verificationCredits?.max || 0,
          max: features.verificationCredits?.max || 0,
        },
        exportCredits: {
          current: features.exportCredits?.max || 0,
          max: features.exportCredits?.max || 0,
        },
      };

      // Update all users assigned to this plan, regardless of planType
      // This ensures users get updated credits immediately when plan is modified
      const updateResult = await User.updateMany(
        { plan: updatedPlan._id },
        { 
          $set: { 
            credits: credits, 
            updatedAt: new Date(),
            // Ensure planType is set for official plans
            ...(updatedPlan.type === 'official' && { planType: 'official' })
          } 
        }
      );

      console.log(`Updated credits for ${updateResult.modifiedCount} users assigned to plan: ${updatedPlan.name}`);

      res.json({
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

  /**
   * --------------------------------
   * SEARCH PLANS
   * --------------------------------
   */
  searchPlans: async (req, res) => {
    try {
      const plans = await Plans.find(req.query);

      if (!plans.length)
        return res.status(404).json({
          success: false,
          message: "No plans found",
        });

      res.json({ success: true, data: plans });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error searching plans",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * DELETE PLAN
   * --------------------------------
   */
  deletePlan: async (req, res) => {
    try {
      const { id } = req.params;

      const deletedPlan = await Plans.findByIdAndDelete(id);
      if (!deletedPlan)
        return res
          .status(404)
          .json({ success: false, message: "Plan not found" });

      res.json({
        success: true,
        message: "Plan deleted successfully",
        plan: deletedPlan,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error deleting plan",
        error: error.message,
      });
    }
  },
};

module.exports = planControllers;
