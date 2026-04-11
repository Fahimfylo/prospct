const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");

const adminController = {
  // ===============================
  // ADD NEW ADMIN
  // ===============================
  addAdmin: async (req, res) => {
    const {
      email,
      password,
      firstName,
      lastName,
      countryCode,
      role = "admin",
    } = req.body;

    try {
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required",
        });
      }

      // Validate countryCode format if provided
      if (countryCode && !/^\+\d{1,3}$/.test(countryCode)) {
        return res.status(400).json({ 
          success: false,
          message: "Invalid country code format. Please use format like +1, +880, etc." 
        });
      }

      const existingAdmin = await Admin.findOne({ email });
      if (existingAdmin) {
        return res.status(400).json({
          success: false,
          message: "Admin with this email already exists",
        });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const newAdmin = new Admin({
        email,
        password: hashedPassword,
        firstName,
        lastName,
        countryCode: countryCode || "+1",
        role,
      });

      await newAdmin.save();

      res.status(201).json({
        success: true,
        message: "Admin added successfully",
      });
    } catch (error) {
      console.error("Add admin error:", error);
      res.status(500).json({
        success: false,
        message: "Error adding admin",
      });
    }
  },

  // ===============================
  // ADMIN LOGIN (FIXED)
  // ===============================
  adminLogin: async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required",
        });
      }

      const admin = await Admin.findOne({ email });
      if (!admin) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      }

      // 🔐 PASSWORD CHECK (THIS WAS MISSING BEFORE)
      const isPasswordMatch = await bcrypt.compare(password, admin.password);
      if (!isPasswordMatch) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      }

      const adminAccessToken = jwt.sign(
        { userId: admin._id, role: admin.role },
        process.env.JWT_SECRET,
        { expiresIn: "8d" },
      );

      res.status(200).json({
        success: true,
        message: "Admin login successful",
        adminAccessToken,
        admin: {
          id: admin._id,
          email: admin.email,
          firstName: admin.firstName,
          lastName: admin.lastName,
          role: admin.role,
        },
      });
    } catch (error) {
      console.error("Admin login error:", error);
      res.status(500).json({
        success: false,
        message: "Server error during admin login",
      });
    }
  },

  // ===============================
  // GET ALL ADMINS (PAGINATION)
  // ===============================
  getAllAdmins: async (req, res) => {
    try {
      let { page = 1, limit = 10 } = req.query;
      page = parseInt(page);
      limit = parseInt(limit);

      const skip = (page - 1) * limit;

      const admins = await Admin.find()
        .select("-password")
        .skip(skip)
        .limit(limit);

      const totalCount = await Admin.countDocuments();

      res.status(200).json({
        success: true,
        admins,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
      });
    } catch (error) {
      console.error("Fetch admins error:", error);
      res.status(500).json({
        success: false,
        message: "Error fetching admins",
      });
    }
  },

  // ===============================
  // SEARCH ADMIN
  // ===============================
  getAdminBySearch: async (req, res) => {
    try {
      const { id, email, firstName, lastName, role } = req.query;

      if (!id && !email && !firstName && !lastName && !role) {
        return res.status(400).json({
          success: false,
          message: "Provide at least one search parameter",
        });
      }

      const query = {};
      if (id) query._id = id;
      if (email) query.email = email;
      if (firstName) query.firstName = { $regex: firstName, $options: "i" };
      if (lastName) query.lastName = { $regex: lastName, $options: "i" };
      if (role) query.role = role;

      const admin = await Admin.findOne(query).select("-password");

      if (!admin) {
        return res.status(404).json({
          success: false,
          message: "Admin not found",
        });
      }

      res.status(200).json({
        success: true,
        admin,
      });
    } catch (error) {
      console.error("Search admin error:", error);
      res.status(500).json({
        success: false,
        message: "Error searching admin",
      });
    }
  },

  getAdminById: async (req, res) => {
    try {
      const { adminId } = req.params;
      const admin = await Admin.findById(adminId).select("-password");

      if (!admin) {
        return res.status(404).json({
          success: false,
          message: "Admin not found",
        });
      }

      res.status(200).json({
        success: true,
        admin,
      });
    } catch (error) {
      console.error("Fetch admin error:", error);
      res.status(500).json({
        success: false,
        message: "Error fetching admin",
      });
    }
  },

  // ===============================
  // UPDATE ADMIN (SAFE FIELDS ONLY)
  // ===============================
  updateAdmin: async (req, res) => {
    try {
      const { adminId } = req.params;

      const allowedUpdates = [
        "firstName",
        "lastName",
        "countryCode",
        "profilePicture",
      ];
      const updates = {};

      allowedUpdates.forEach((field) => {
        if (req.body[field] !== undefined) {
          // Validate countryCode format if provided
          if (field === "countryCode" && req.body[field] && !/^\+\d{1,3}$/.test(req.body[field])) {
            return res.status(400).json({
              success: false,
              message: "Invalid country code format. Please use format like +1, +880, etc."
            });
          }
          updates[field] = req.body[field];
        }
      });

      const updatedAdmin = await Admin.findByIdAndUpdate(adminId, updates, {
        new: true,
      }).select("-password");

      if (!updatedAdmin) {
        return res.status(404).json({
          success: false,
          message: "Admin not found",
        });
      }

      res.status(200).json({
        success: true,
        message: "Admin updated successfully",
        admin: updatedAdmin,
      });
    } catch (error) {
      console.error("Update admin error:", error);
      res.status(500).json({
        success: false,
        message: "Error updating admin",
      });
    }
  },

  // ===============================
  // DELETE ADMIN
  // ===============================
  deleteAdmin: async (req, res) => {
    try {
      const { adminId } = req.params;

      const deletedAdmin = await Admin.findByIdAndDelete(adminId);

      if (!deletedAdmin) {
        return res.status(404).json({
          success: false,
          message: "Admin not found",
        });
      }

      res.status(200).json({
        success: true,
        message: "Admin deleted successfully",
      });
    } catch (error) {
      console.error("Delete admin error:", error);
      res.status(500).json({
        success: false,
        message: "Error deleting admin",
      });
    }
  },

  // ===============================
  // DELETE ALL ADMINS
  // ===============================
  deleteAllAdmins: async (req, res) => {
    try {
      await Admin.deleteMany({});
      res.status(200).json({
        success: true,
        message: "All admins deleted successfully",
      });
    } catch (error) {
      console.error("Delete all admins error:", error);
      res.status(500).json({
        success: false,
        message: "Error deleting admins",
      });
    }
  },
};

module.exports = adminController;
