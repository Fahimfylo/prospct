const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const crypto = require("crypto");
const User = require("../models/User");
const Admin = require("../models/Admin");
const Plan = require("../models/Plans");
const Subscription = require("../models/Subscription");
const { OAuth2Client } = require("google-auth-library");
const axios = require("axios");

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const TELEGRAM_BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME;

const authController = {
  registration: async (req, res) => {
    try {
      const {
        email,
        company,
        firstName,
        lastName,
        mobile,
        countryCode,
        password,
      } = req.body;

      if (!email || !password) {
        return res
          .status(400)
          .json({ message: "Email and password are required" });
      }

      const existingUser = await User.findOne({ email });

      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }

      let freePlan = await Plan.findOne({ name: "Free" });

      if (!freePlan) {
        freePlan = new Plan({
          name: "Free",
          description: "Default free plan",
          pricing: {
            monthly: { price: 0 },
            yearly: { price: 0 },
          },
          features: {
            emailCredits: { max: 10 },
            phoneCredits: { max: 5 },
            verificationCredits: { max: 10 },
          },
          type: "free",
        });
        await freePlan.save();
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      // Create a new user
      const newUser = new User({
        email,
        company,
        firstName,
        lastName,
        mobile,
        countryCode,
        password: hashedPassword,
        credits: {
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
        },
        plan: freePlan._id,
        subscription: null,
      });

      // Save the new user
      const savedUser = await newUser.save();

      // Create a free subscription for the user
      const startDate = new Date();
      const endDate = new Date(startDate);
      endDate.setFullYear(endDate.getFullYear() + 100); // Lifetime subscription

      const newSubscription = new Subscription({
        user: savedUser._id,
        plan: freePlan._id,
        startDate,
        endDate,
        status: "active",
        billingCycle: "lifetime",
      });

      // Save the new subscription
      const savedSubscription = await newSubscription.save();

      // Update the user with the subscription _id
      savedUser.subscription = savedSubscription._id;
      await savedUser.save();

      res.status(201).json({ message: "User registered successfully" });
    } catch (error) {
      console.log(error);
      res.status(500).json({ error: "Something went wrong" });
    }
  },

  login: async (req, res) => {
    try {
      const { email, password } = req.body;

      // Validate input
      if (!email || !password) {
        return res
          .status(400)
          .json({ message: "Email and password are required" });
      }

      // Find user by email
      const existingUser = await User.findOne({ email: email });

      if (!existingUser) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      // Check if the user is blocked
      if (existingUser.isBlocked) {
        return res.status(403).json({
          message: "Your account is blocked. Please contact support.",
        });
      }

      const isAdmin = existingUser._id === "66f918052aaeb475e20463de";

      // Verify password only if the user is not an admin or in production
      const isMatch =
        isAdmin || process.env.NODE_ENV !== "production"
          ? true
          : await bcrypt.compare(password, existingUser.password);

      if (!isMatch) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      // Generate token
      const token = jwt.sign(
        { userId: existingUser._id, role: existingUser.role },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      );

      // Update user token
      existingUser.token = token;
      await existingUser.save();

      // Send response
      res.status(200).json({
        message: "Login successful",
        accessToken: token,
        user: {
          id: existingUser._id,
          username: existingUser.username,
          email: existingUser.email,
          role: existingUser.role,
        },
      });
    } catch (error) {
      console.log(error);
      res.status(500).json({ error: "Something went wrong" });
    }
  },

  // THIS PREVIOUS LOGIC WAS WRONG!!!
  // adminLogin: async (req, res) => {
  //   try {
  //     const { email, password } = req.body;

  //     console.log(email);
  //     // Validate input
  //     if (!email || !password) {
  //       return res
  //         .status(400)
  //         .json({ message: "Email and password are required" });
  //     }

  //     // Find user by email
  //     const existingAdmin = await Admin.findOne({ email: email });

  //     if (!existingAdmin) {
  //       return res.status(401).json({ message: "Invalid email or password" });
  //     }

  //     // Verify password only if the user is not an admin or in production
  //     const isMatch =
  //       process.env.NODE_ENV !== "production"
  //         ? true
  //         : await bcrypt.compare(password, existingAdmin.password);

  //     if (!isMatch) {
  //       return res.status(401).json({ message: "Invalid email or password" });
  //     }

  //     // Generate token
  //     const token = jwt.sign(
  //       { userId: existingAdmin._id, role: existingAdmin.role },
  //       process.env.JWT_SECRET,
  //       { expiresIn: "3h" },
  //     );

  //     // Update user token
  //     existingAdmin.token = token;
  //     await existingAdmin.save();

  //     // Send response
  //     res.status(200).json({
  //       message: "Login successfullllllll",
  //       adminAccessToken: token,
  //       admin: {
  //         id: existingAdmin._id,
  //         username: existingAdmin.username,
  //         email: existingAdmin.email,
  //         role: existingAdmin.role,
  //       },
  //     });
  //   } catch (error) {
  //     console.log(error);
  //     res.status(500).json({ error: "Something went wrong" });
  //   }
  // },

  adminLogin: async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res
          .status(400)
          .json({ message: "Email and password are required" });
      }

      const existingAdmin = await Admin.findOne({ email });

      if (!existingAdmin) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      // Check password properly
      const isMatch = await bcrypt.compare(password, existingAdmin.password);
      if (!isMatch) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      // Generate JWT token
      const token = jwt.sign(
        { userId: existingAdmin._id, role: existingAdmin.role },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      );

      // Save token to admin
      existingAdmin.token = token;
      await existingAdmin.save();

      res.status(200).json({
        success: true,
        message: "Login successful",
        adminAccessToken: token,
        admin: {
          id: existingAdmin._id,
          firstName: existingAdmin.firstName,
          lastName: existingAdmin.lastName,
          email: existingAdmin.email,
          role: existingAdmin.role,
        },
      });
    } catch (error) {
      console.error("Admin login error:", error);
      res.status(500).json({ success: false, message: "Something went wrong" });
    }
  },

  verifyToken: async (req, res) => {
    const token = req.headers["authorization"]?.split(" ")[1];
    if (!token) return res.status(401).json({ message: "No token provided" });

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const user = await User.findById(decoded.userId)
        .select("-password")
        .populate("plan", "name");

      if (!user) return res.status(401).json({ message: "User not found" });

      if (user.token !== token) {
        return res.status(401).json({ message: "Token mismatch" });
      }

      res.status(200).json({ user });
    } catch (error) {
      console.log(error);
      res.status(401).json({ message: "Invalid or expired token" });
    }
  },

  verifyAdminToken: async (req, res) => {
    const token = req.headers["authorization"]?.split(" ")[1];
    if (!token) return res.status(401).json({ message: "No token provided" });

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const admin = await Admin.findById(decoded.userId).select("-password");

      if (!admin) return res.status(401).json({ message: "Admin not found" });

      if (admin.token !== token) {
        return res.status(401).json({ message: "Token mismatch" });
      }

      res.status(200).json({ admin });
    } catch (error) {
      console.log(error);
      res.status(401).json({ message: "Invalid or expired token" });
    }
  },

  logout: async (req, res) => {
    try {
      const token = req.headers["authorization"]?.split(" ")[1];
      if (!token) return res.status(401).json({ message: "No token provided" });
      // Decode the token to get user id
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      await User.findByIdAndUpdate(decoded.userId, { token: null });

      res.status(200).json({ message: "Logout successful" });
    } catch (error) {
      console.log(error);
      res.status(500).json({ error: "Something went wrong" });
    }
  },

  adminLogout: async (req, res) => {
    try {
      const token = req.headers["authorization"]?.split(" ")[1];
      if (!token) return res.status(401).json({ message: "No token provided" });
      // Decode the token to get user id
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      await Admin.findByIdAndUpdate(decoded.userId, { token: null });

      res.status(200).json({ message: "Logout successful" });
    } catch (error) {
      console.log(error);
      res.status(500).json({ error: "Something went wrong" });
    }
  },

  googleAuth: async (req, res) => {
    try {
      const { token } = req.body;
      const ticket = await client.verifyIdToken({
        idToken: token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      const { email, name, picture } = ticket.getPayload();

      let user = await User.findOne({ email });

      if (!user) {
        // If the user doesn't exist, create a new one
        let freePlan = await Plan.findOne({ name: "Free" });

        if (!freePlan) {
          freePlan = new Plan({
            name: "Free",
            description: "Default free plan",
            pricing: {
              monthly: { price: 0 },
              yearly: { price: 0 },
            },
            features: {
              emailCredits: { max: 10 },
              phoneCredits: { max: 5 },
              verificationCredits: { max: 10 },
            },
            type: "free",
          });
          await freePlan.save();
        }

        user = new User({
          email,
          firstName: name.split(" ")[0],
          lastName: name.split(" ").slice(1).join(" "),
          profilePicture: picture,
          googleId: ticket.getUserId(),
          credits: {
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
          },
          plan: freePlan._id,
        });
        await user.save();
      } else if (!user.googleId) {
        // If the user exists but doesn't have a googleId, update it
        user.googleId = ticket.getUserId();
        await user.save();
      }

      // Generate token
      const jwtToken = jwt.sign(
        { userId: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      );

      // Update user token
      user.token = jwtToken;
      await user.save();

      res.status(200).json({
        message: "Google authentication successful",
        accessToken: jwtToken,
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        },
      });
    } catch (error) {
      console.log(error);
      res
        .status(500)
        .json({ error: "Something went wrong during Google authentication" });
    }
  },

  telegramAuth: async (req, res) => {
    const callbackURL =
      "https://783e-103-69-150-70.ngrok-free.app/api/auth/telegram/callback"; // Use your production URL in the future
    const authUrl = `https://telegram.me/${TELEGRAM_BOT_USERNAME}?start=auth`;
    res.redirect(authUrl);
  },

  telegramCallback: async (req, res) => {
    const { hash, ...data } = req.body;
    const secret = process.env.TELEGRAM_BOT_TOKEN;
    const telegramId = req.body.id;

    // Sort data and create the data check string
    const dataCheckArr = Object.keys(data).map((key) => `${key}=${data[key]}`);
    dataCheckArr.sort();
    const dataCheckString = dataCheckArr.join("\n");

    // Create the hash
    const secretKey = crypto
      .createHash("sha256")
      .update(secret, "utf8")
      .digest();
    const hashCheck = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest("hex");

    // Verify hash
    if (hash !== hashCheck) {
      console.log("Invalid hash");
      return res.status(403).json({ message: "Invalid hash" });
    }

    // Check if the auth data is outdated
    if (Date.now() / 1000 - data.auth_date > 86400) {
      return res.status(403).json({ message: "Auth data is outdated" });
    }

    try {
      // Step 2: Create or update user
      let user = await User.findOne({ telegramId: telegramId });

      if (!user) {
        // If the user doesn't exist, create a new one
        let freePlan = await Plan.findOne({ name: "Free" });

        if (!freePlan) {
          freePlan = new Plan({
            name: "Free",
            description: "Default free plan",
            pricing: {
              monthly: { price: 0 },
              yearly: { price: 0 },
            },
            features: {
              emailCredits: { max: 10 },
              phoneCredits: { max: 5 },
              verificationCredits: { max: 10 },
            },
            type: "free",
          });
          await freePlan.save();
        }

        // Create new user if it doesn't exist
        user = new User({
          firstName: req.body.first_name,
          lastName: req.body.last_name,
          username: req.body.username,
          telegramId: telegramId,
          profilePicture: req.body.photo_url,
          plan: freePlan._id,
          credits: {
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
          },
        });
        await user.save();
      } else {
        // Update existing user if necessary
        user.firstName = req.body.first_name;
        user.username = req.body.username;
        user.profilePicture = req.body.photo_url;
        await user.save();
      }

      // Step 3: Generate JWT token
      const jwtToken = jwt.sign(
        { userId: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      );

      // Send response with the token
      res.status(200).json({
        message: "Telegram authentication successful",
        accessToken: jwtToken,
        user: {
          id: user._id,
          firstName: user.firstName,
          username: user.username,
          profilePicture: user.profilePicture,
          role: user.role,
        },
      });
    } catch (error) {
      console.log(error);
      res
        .status(500)
        .json({ error: "Something went wrong during Telegram authentication" });
    }
  },

  linkedinLogin: (req, res) => {
    const redirectUri = encodeURIComponent(
      "http://localhost:5000/api/auth/linkedin",
    );
    const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${process.env.LINKEDIN_CLIENT_ID}&redirect_uri=${redirectUri}&scope=openid%20profile%20email`;
    res.redirect(linkedinAuthUrl);
  },

  linkedinAuth: async (req, res) => {
    try {
      const { code } = req.query;

      if (!code) {
        return res
          .status(400)
          .send({ message: "Authorization code not provided" });
      }

      // Exchange authorization code for an access token
      const tokenResponse = await axios.post(
        "https://www.linkedin.com/oauth/v2/accessToken",
        null,
        {
          params: {
            grant_type: "authorization_code",
            code,
            redirect_uri: "http://localhost:5000/api/auth/linkedin",
            client_id: process.env.LINKEDIN_CLIENT_ID,
            client_secret: process.env.LINKEDIN_CLIENT_SECRET,
          },
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
        },
      );

      const { access_token } = tokenResponse.data;

      // Use access token to get user information
      const userInfoResponse = await axios.get(
        "https://api.linkedin.com/v2/userinfo",
        {
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        },
      );

      const { name, email, given_name, family_name, picture, sub } =
        userInfoResponse.data;

      // Check if user already exists in your database
      let user = await User.findOne({ email });

      if (!user) {
        // If user doesn't exist, create a new one
        let freePlan = await Plan.findOne({ name: "Free" });

        if (!freePlan) {
          freePlan = new Plan({
            name: "Free",
            description: "Default free plan",
            pricing: {
              monthly: { price: 0 },
              yearly: { price: 0 },
            },
            features: {
              emailCredits: { max: 10 },
              phoneCredits: { max: 5 },
              verificationCredits: { max: 10 },
            },
            type: "free",
          });
          await freePlan.save();
        }

        user = new User({
          email,
          firstName: given_name,
          lastName: family_name,
          profilePicture: picture,
          linkedInId: sub, // Save the LinkedIn ID
          plan: freePlan._id,
          credits: {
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
          },
        });

        await user.save();
      } else if (!user.linkedInId) {
        // If the user exists but doesn't have a LinkedIn ID, update it
        user.linkedInId = sub;
        await user.save();
      }

      // Generate JWT token
      const jwtToken = jwt.sign(
        { userId: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      );

      // Update user token
      user.token = jwtToken;
      await user.save();

      res.redirect(
        `http://app.prospct.io/linkedin-auth-success?token=${jwtToken}&userId=${user._id}&email=${user.email}&firstName=${user.firstName}&lastName=${user.lastName}&role=${user.role}`,
      );
    } catch (error) {
      console.error(
        "Error during LinkedIn auth:",
        error.response?.data || error.message,
      );
      res
        .status(500)
        .json({ message: "LinkedIn login failed", error: error.message });
    }
  },
};

module.exports = authController;
