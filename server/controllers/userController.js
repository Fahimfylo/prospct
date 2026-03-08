const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const crypto = require("crypto");
const User = require("../models/User");
const Admin = require("../models/Admin");
const Plan = require("../models/Plans");
const Subscription = require("../models/Subscription");
const axios = require("axios");

const userController = {
  getAllUsers: async (req, res) => {
    try {
      let { page = 1, limit = 10 } = req.query;
      page = parseInt(page, 10);
      limit = parseInt(limit, 10);

      if (isNaN(page) || page <= 0) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid page number" });
      }

      if (isNaN(limit) || limit <= 0) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid limit value" });
      }

      const skip = (page - 1) * limit;
      const users = await User.find()
        .select("-password")
        .skip(skip)
        .limit(limit)
        .populate("plan")
        .populate("subscription")
        .exec();
      const totalCount = await User.countDocuments();

      return res.status(200).json({
        success: true,
        users,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
      });
    } catch (error) {
      console.error("Error fetching users", error);
      return res.status(500).json({
        success: false,
        message: "Error fetching users",
        error: error.message,
      });
    }
  },

  getUserBySearch: async (req, res) => {
    try {
      // Extract search query, page, and limit from request query params
      const { searchQuery = "", page = 1, limit = 10 } = req.query;
  
      // Ensure valid pagination values
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      if (pageNumber <= 0 || limitNumber <= 0) {
        return res.status(400).json({ success: false, message: "Invalid pagination values." });
      }
  
      // Define the search condition with case-insensitive regex for multiple fields
      // Define the search condition with case-insensitive regex for multiple fields
    const searchConditions = {
      $or: [
        { email: { $regex: searchQuery, $options: "i" } },
        { firstName: { $regex: searchQuery, $options: "i" } },
        { lastName: { $regex: searchQuery, $options: "i" } },
        { mobile: { $regex: searchQuery, $options: "i" } }, // Adjust as per field type
      ],
    };
  
      // Perform the query with pagination
      const skip = (pageNumber - 1) * limitNumber;
      const users = await User.find(searchConditions)
        .select("-password") // Exclude sensitive fields like password
        .skip(skip)
        .limit(limitNumber)
        .populate("plan") // Populate referenced fields
        .populate("subscription")
        .exec();
  
      // Count total documents matching the search conditions
      const totalCount = await User.countDocuments(searchConditions);
  
      // Handle no matching users
      if (users.length === 0) {
        return res.status(404).json({ success: false, message: "No users found matching your search." });
      }
  
      // Return paginated and filtered users
      return res.status(200).json({
        success: true,
        users,
        totalCount,
        totalPages: Math.ceil(totalCount / limitNumber),
        currentPage: pageNumber,
      });
    } catch (error) {
      console.error("Error searching users:", error);
      return res.status(500).json({
        success: false,
        message: "An error occurred while searching for users.",
        error: error.message,
      });
    }
  },
  



  addUser: async (req, res) => {
    const {
      email,
      password,
      firstName,
      lastName,
      mobile,
      countryCode,
      company,
      googleId,
      telegramId,
      linkedInId,
      profilePicture,
      credits,
      selectedPlan,
      selectedStatus = "active",
      selectedBillingCycle = "monthly",
      role = "user",
    } = req.body;
  
    try {
      // Check for existing user
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({ message: "Email already in use." });
      }
  
      // Validate role
      if (!["user", "admin"].includes(role)) {
        return res.status(400).json({ message: "Invalid role specified." });
      }
  
      // Hash password if provided
      const hashedPassword = password ? await bcrypt.hash(password, 10) : null;
  
      // Fetch the plan
      const plan = await Plan.findOne({ name: selectedPlan });
      if (!plan) {
        return res.status(400).json({ message: "Invalid plan selected." });
      }
  
      // Set dynamic credits based on the selected plan
      const userCredits = credits || {
        emailCredits: { current: 0, max: plan.features?.emailCredits?.max || 0 },
        phoneCredits: { current: 0, max: plan.features?.phoneCredits?.max || 0 },
        verificationCredits: { current: 0, max: plan.features?.verificationCredits?.max || 0 },
        exportCredits: { current: 0, max: plan.features?.exportCredits?.max || 0 },
      };
  
      // Create user
      const newUser = new User({
        email,
        password: hashedPassword,
        firstName,
        lastName,
        mobile,
        countryCode,
        company,
        googleId,
        telegramId,
        linkedInId,
        profilePicture,
        credits: userCredits,
        plan: plan._id,
        role,
      });
  
          const savedUser = await newUser.save();

      // Create a free subscription for the user
      const startDate = new Date();
      const endDate = new Date(startDate);
      endDate.setFullYear(endDate.getFullYear() + 100); // Lifetime subscription

      const newSubscription = new Subscription({
        user: savedUser._id,
        plan: plan._id,
        startDate,
        endDate,
        status: selectedStatus,
        billingCycle: selectedBillingCycle,
      });

      // Save the new subscription
      const savedSubscription = await newSubscription.save();

      // Update the user with the subscription _id
      savedUser.subscription = savedSubscription._id;
      await savedUser.save();
  
      res.status(201).json({ success: true, message: "User created successfully.", user: newUser });
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(500).json({ success: false, message: "Error creating user.", error: error.message });
    }
  },
  
  

  getCurrentUser: async (req, res) => {
    try {
      const userId = req.user?._id;
      if (!userId) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
      }

      const user = await User.findById(userId).select("-password");
      if (!user) {
        return res.status(404).json({ success: false, message: "User not found" });
      }

      return res.status(200).json({ success: true, user });
    } catch (error) {
      console.error("Error fetching current user:", error);
      return res.status(500).json({ success: false, message: "Error fetching current user", error: error.message });
    }
  },

  updateUser: async (req, res) => {
    const userId = req.params.userId; // Retrieve userId from the URL parameter
  
    const {
      email,
      password,
      firstName,
      lastName,
      mobile,
      countryCode,
      company,
      googleId,
      telegramId,
      linkedInId,
      profilePicture,
      credits, // Handle updates to credits
      selectedPlan,
      selectedStatus,
      selectedBillingCycle,
      isBlocked, // Update for blocking/unblocking the user
      role, // Update user role if needed
    } = req.body;
  
    try {
      // Find the user by ID
      const existingUser = await User.findById(userId);
      if (!existingUser) {
        return res.status(404).json({ message: "User not found" });
      }
  
      // Check if the email is being updated and ensure it is unique
      if (email && email !== existingUser.email) {
        const emailExists = await User.findOne({ email });
        if (emailExists) {
          return res.status(400).json({ message: "Email already in use" });
        }
      }
  
      // Hash the password if provided
      let updatedPassword = existingUser.password;
      if (password) {
        updatedPassword = await bcrypt.hash(password, 10);
      }
  
// Only update plan if provided (avoid creating undefined plans)
      let plan;
      if (selectedPlan) {
        plan = await Plan.findOne({ name: selectedPlan });
        if (!plan) {
          plan = new Plan({
            name: selectedPlan,
            description: req.body.planDescription || "Default Plan Description",
            pricing: req.body.pricing || {},
            duration: req.body.duration || "lifetime",
            features: req.body.features || {},
            status: req.body.planStatus || "active",
            type: req.body.planType || "custom",
            userId: userId,
            recommended: req.body.recommended || false,
          });
          await plan.save();
        }
      }

      // Update all provided fields for the user
      existingUser.email = email || existingUser.email;
      existingUser.firstName = firstName || existingUser.firstName;
      existingUser.lastName = lastName || existingUser.lastName;
      existingUser.mobile = mobile || existingUser.mobile;
      existingUser.countryCode = countryCode || existingUser.countryCode;
      existingUser.company = company || existingUser.company;
      existingUser.googleId = googleId || existingUser.googleId;
      existingUser.telegramId = telegramId || existingUser.telegramId;
      existingUser.linkedInId = linkedInId || existingUser.linkedInId;

      // Explicitly allow empty string to clear profile picture
      if (profilePicture !== undefined) {
        existingUser.profilePicture = profilePicture;
      }

      existingUser.password = updatedPassword;

      if (plan) {
        existingUser.plan = plan._id;
      }

      existingUser.isBlocked = isBlocked !== undefined ? isBlocked : existingUser.isBlocked;
      existingUser.role = role || existingUser.role;
  
      // Update credits if provided
      if (credits) {
        if (credits.emailCredits) {
          existingUser.credits.emailCredits.current = credits.emailCredits.current || existingUser.credits.emailCredits.current;
          existingUser.credits.emailCredits.max = credits.emailCredits.max || existingUser.credits.emailCredits.max;
        }
        if (credits.phoneCredits) {
          existingUser.credits.phoneCredits.current = credits.phoneCredits.current || existingUser.credits.phoneCredits.current;
          existingUser.credits.phoneCredits.max = credits.phoneCredits.max || existingUser.credits.phoneCredits.max;
        }
        if (credits.verificationCredits) {
          existingUser.credits.verificationCredits.current = credits.verificationCredits.current || existingUser.credits.verificationCredits.current;
          existingUser.credits.verificationCredits.max = credits.verificationCredits.max || existingUser.credits.verificationCredits.max;
        }
        if (credits.exportCredits) {
          existingUser.credits.exportCredits.current = credits.exportCredits.current || existingUser.credits.exportCredits.current;
          existingUser.credits.exportCredits.max = credits.exportCredits.max || existingUser.credits.exportCredits.max;
        }
      }
  
      // Save the updated user
      await existingUser.save();
  
      // Update the subscription if it exists
      const existingSubscription = await Subscription.findOne({ user: existingUser._id });
      if (existingSubscription) {
        if (plan) {
          existingSubscription.plan = plan._id;
        }
        existingSubscription.status = selectedStatus || existingSubscription.status;
        existingSubscription.billingCycle = selectedBillingCycle || existingSubscription.billingCycle;
        await existingSubscription.save();
      }
  
      res.status(200).json({
        success: true,
        message: "User updated successfully",
        user: existingUser,
      });
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({
        success: false,
        message: "Error updating user",
        error: error.message,
      });
    }
  },

  // Upload profile picture and update the user's profilePicture field
  uploadProfilePicture: async (req, res) => {
    try {
      const userId = req.user._id;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Save the relative URL to the profile picture
      user.profilePicture = `/uploads/images/${file.filename}`;
      await user.save();

      res.status(200).json({ success: true, message: "Profile picture updated", user });
    } catch (error) {
      console.error("Error uploading profile picture:", error);
      res.status(500).json({ success: false, message: "Failed to upload profile picture", error: error.message });
    }
  },

  deleteUser: async (req, res) => {
    const { userId } = req.params;
  
    try {
      // Find and delete the user
      const deletedUser = await User.findByIdAndDelete(userId);
  
      if (!deletedUser) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }
  
      res.status(200).json({
        success: true,
        message: "User deleted successfully",
        user: deletedUser,
      });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({
        success: false,
        message: "Error deleting user",
        error: error.message,
      });
    }
  },
  deleteAllUsers: async (req, res) => {
    try {
      // Delete all users in the collection
      await User.deleteMany({});
  
      res.status(200).json({
        success: true,
        message: "All users deleted successfully",
      });
    } catch (error) {
      console.error("Error deleting all users:", error);
      res.status(500).json({
        success: false,
        message: "Error deleting all users",
        error: error.message,
      });
    }
  },
  toggleIsBlocked: async (req, res) => {
    const { userId } = req.params;
    const { isBlocked } = req.body; // Optional: Can be set to true or false
  
    try {
      // Find user by ID
      const user = await User.findById(userId);
  
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }
  
      // Toggle `isBlocked` status or set it explicitly if provided
      user.isBlocked = typeof isBlocked !== "undefined" ? isBlocked : !user.isBlocked;
      const updatedUser = await user.save();
  
      res.status(200).json({
        success: true,
        message: "User isBlocked status updated successfully",
        user: updatedUser,
      });
    } catch (error) {
      console.error("Error updating isBlocked status:", error);
      res.status(500).json({
        success: false,
        message: "Error updating isBlocked status",
        error: error.message,
      });
    }
  },

  updateUserWithField: async (req, res) => {
    const { userId, updates } = req.body;
  
    try {
      const updatedUser = await User.findByIdAndUpdate(userId, updates, {
        new: true,
        runValidators: true,
      });
  
      if (!updatedUser) {
        return res.status(404).json({ error: "User not found" });
      }
  
      res.status(200).json(updatedUser);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },

   // Count total users
   countTotalUsers: async (req, res) => {
    try {
      const totalUsers = await User.countDocuments();

      res.status(200).json({
        success: true,
        message: "Total users counted successfully.",
        totalUsers,
      });
    } catch (error) {
      console.error("Error counting total users:", error);
      res.status(500).json({
        success: false,
        message: "Error counting total users.",
        error: error.message,
      });
    }
  }
  
      
  
};

module.exports = userController;
