// models/Team.js
const mongoose = require("mongoose");

const memberSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null, // will be set after authentication
  },
  firstName: String,
  lastName: String,
  email: { type: String, required: true },
  company: String,
  mobile: String,
  countryCode: String,
  role: { type: String, enum: ["member"], default: "member" },
  status: { type: String, enum: ["pending", "joined"], default: "pending" }, // pending until they join
});

const teamSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true },
  members: [memberSchema],
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Team", teamSchema);
