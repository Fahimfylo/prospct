const CustomPlan = require("../models/CustomPlan");
const User = require("../models/User");

const customPlanControllers = {
  /**
   * --------------------------------
   * GET ALL CUSTOM PLANS
   * --------------------------------
   */
  getCustomPlans: async (req, res) => {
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

      const plans = await CustomPlan.find()
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 });

      const totalCount = await CustomPlan.countDocuments();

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
        message: "Error fetching custom plans.",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * GET CUSTOM PLAN BY ID
   * --------------------------------
   */
  getCustomPlanById: async (req, res) => {
    try {
      const { id } = req.params;

      const plan = await CustomPlan.findById(id);
      if (!plan) {
        return res.status(404).json({
          success: false,
          message: "Custom plan not found",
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
   * ADD CUSTOM PLAN
   * --------------------------------
   */
  addCustomPlan: async (req, res) => {
    try {
      const {
        name,
        description,
        pricing,
        features,
        status,
        recommended,
        duration,
        assigned,
        maxUsers,
      } = req.body;

      if (!name || !pricing || !features) {
        return res.status(400).json({
          success: false,
          message: "Missing required fields",
        });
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

      const newPlan = await CustomPlan.create({
        name,
        description,
        pricing: pricingWithFinal,
        features: {
          ...features,
          customFeatures: features.customFeatures || [],
        },
        status: status || "active",
        type: "custom",
        recommended: recommended || false,
        duration,
        assigned: assigned || [],
        maxUsers: maxUsers || 1,
      });

      res.status(201).json({
        success: true,
        message: "Custom plan added successfully",
        plan: newPlan,
      });
    } catch (error) {
      if (error.code === 11000 || error.message.includes("duplicate key")) {
        const planName = req.body.name || "This plan";
        return res.status(400).json({
          success: false,
          message: `${planName} plan already exists`,
        });
      }
      res.status(500).json({
        success: false,
        message: "Error adding custom plan",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * UPDATE CUSTOM PLAN
   * --------------------------------
   */
  updateCustomPlan: async (req, res) => {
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

      const updatedPlan = await CustomPlan.findByIdAndUpdate(id, updateData, {
        new: true,
      });

      if (!updatedPlan)
        return res
          .status(404)
          .json({ success: false, message: "Custom plan not found" });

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

      // Update all users assigned to this custom plan, regardless of planType
      // This ensures users get updated credits immediately when plan is modified
      const updateResult = await User.updateMany(
        { plan: updatedPlan._id },
        { 
          $set: { 
            credits: credits, 
            updatedAt: new Date(),
            // Ensure planType is set for custom plans
            planType: 'custom'
          } 
        }
      );

      console.log(`Updated credits for ${updateResult.modifiedCount} users assigned to custom plan: ${updatedPlan.name}`);

      res.json({
        success: true,
        message: "Custom plan updated successfully",
        plan: updatedPlan,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error updating custom plan",
        error: error.message,
      });
    }
  },

  /**
   * --------------------------------
   * DELETE CUSTOM PLAN
   * --------------------------------
   */
  deleteCustomPlan: async (req, res) => {
    try {
      const { id } = req.params;

      const deletedPlan = await CustomPlan.findByIdAndDelete(id);
      if (!deletedPlan)
        return res
          .status(404)
          .json({ success: false, message: "Custom plan not found" });

      res.json({
        success: true,
        message: "Custom plan deleted successfully",
        plan: deletedPlan,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error deleting custom plan",
        error: error.message,
      });
    }
  },
};

module.exports = customPlanControllers;
