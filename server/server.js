const { loadSettingsToCache } = require("./utils/systemSettings");
const express = require("express");
const cors = require("cors");
const path = require("path");
const { initSocket } = require("./utils/socket");
const http = require("http");
const bodyParser = require("body-parser");

const connectDB = require("./config/db");

// Routes
const authRoutes = require("./routes/authRoutes");
const searchRoutes = require("./routes/searchRoutes");
const savedRoutes = require("./routes/savedRoutes");
const recentSearchRoutes = require("./routes/recentSearchRoutes");
const creditRoutes = require("./routes/creditRoutes");
const listRoutes = require("./routes/listRoutes");
const folderRoutes = require("./routes/folderRoutes");
const savedSearchRoutes = require("./routes/savedSearchRoutes");
const emailVerificationRoute = require("./routes/emailVerificationRoute");
const planRoutes = require("./routes/planRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const userRoutes = require("./routes/userRoutes");
const couponRoutes = require("./routes/couponRoutes");
const adminRoutes = require("./routes/adminRoutes");
const systemSettingRoutes = require("./routes/systemSettingRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const dataRoutes = require("./routes/dataRoutes");
const apiHealthRoutes = require("./routes/apiHealthRoutes");
const teamRoutes = require("./routes/teamRoutes"); // ✅ NEW
const importRoutes = require("./routes/importRoutes");

const app = express();
const PORT = 4000;

/* -------------------- DB & System Settings -------------------- */
connectDB().then(() => {
  console.log("MongoDB connected ✅");
  loadSettingsToCache()
    .then(() => console.log("System settings loaded into cache ✅"))
    .catch((err) => console.error("Failed to load system settings:", err));
});

/* -------------------- Middleware -------------------- */
app.use("/payment/stripe/webhook", express.raw({ type: "application/json" }));
app.use(express.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

/* -------------------- Server & Socket -------------------- */
const server = http.createServer(app);
initSocket(server);

/* -------------------- CORS -------------------- */
const corsOptions = {
  origin: [
    "https://app.prospct.io",
    "http://localhost:5173",
    "https://9934-103-187-68-228.ngrok-free.app",
  ],
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

/* -------------------- Routes -------------------- */
app.use("/api/auth", authRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/saved", savedRoutes);
app.use("/api/credits", creditRoutes);
app.use("/api/list", listRoutes);
app.use("/api/list/folder", folderRoutes);
app.use("/api/recent-searches", recentSearchRoutes);
app.use("/api/saved-searches", savedSearchRoutes);
app.use("/api/email-verify", emailVerificationRoute);
app.use("/api/plans", planRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/users", userRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/admins", adminRoutes);
app.use("/api/admin/settings", systemSettingRoutes);
app.use("/api/admin/api-health", apiHealthRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/data", dataRoutes);
app.use("/api/team", teamRoutes); 
app.use("/api/import", importRoutes);

/* -------------------- Root -------------------- */
app.get("/", (req, res) => res.send("Server is working fine."));

/* -------------------- Static Uploads -------------------- */
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* -------------------- Start Server -------------------- */
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
