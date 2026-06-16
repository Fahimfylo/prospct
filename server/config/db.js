require("dotenv").config();
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 30000,
      connectTimeoutMS: 30000,
      socketTimeoutMS: 300000,
      maxPoolSize: 50,
      minPoolSize: 5,
    });

    mongoose.connection.on("connected", () => {
      console.log("[MONGO] Connected successfully");
    });

    mongoose.connection.on("error", (err) => {
      console.error("[MONGO] Connection error:", err.message);
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("[MONGO] Disconnected");
    });

    const states = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
    console.log(`[MONGO] Connection state: ${states[mongoose.connection.readyState]}`);
  } catch (err) {
    console.error("[MONGO] Connection failed:", err.message);
    // Do NOT call process.exit(1) - let the server keep running
  }
};

// Graceful shutdown
process.on("SIGINT", async () => {
  await mongoose.connection.close();
  process.exit(0);
});

module.exports = connectDB;
