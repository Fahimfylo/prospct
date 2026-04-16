// models/Team.js
const mongoose = require("mongoose");

// ===============================
// MEMBER SUBDOCUMENT
// ===============================
const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null, // null until user registers
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    firstName: {
      type: String,
      trim: true,
      maxlength: 50,
    },

    lastName: {
      type: String,
      trim: true,
      maxlength: 50,
    },

    company: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    countryCode: {
      type: String,
      trim: true,
      maxlength: 5,
    },

    role: {
      type: String,
      enum: ["owner", "admin", "member"],
      default: "member",
    },

    status: {
      type: String,
      enum: ["pending", "joined"],
      default: "pending",
    },

    joinedAt: {
      type: Date,
    },
  },
  { _id: false }, // prevent unnecessary ObjectId for each member
);

// ===============================
// TEAM SCHEMA
// ===============================
const teamSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    members: {
      type: [memberSchema],
      default: [],
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true, // adds createdAt + updatedAt automatically
  },
);

// ===============================
// INDEXES (IMPORTANT)
// ===============================

// Fast lookup for team by owner (workspace context resolution)
teamSchema.index({ owner: 1 });

// Fast lookup for team members by email
teamSchema.index({ "members.email": 1 });

// Fast lookup for team members by user reference
teamSchema.index({ "members.user": 1 });

// Prevent duplicate emails inside same team
teamSchema.index(
  { _id: 1, "members.email": 1 },
  {
    unique: true,
    partialFilterExpression: { "members.email": { $exists: true } },
  },
);

// ===============================
// METHODS (CLEAN + SAFE)
// ===============================

// Add member safely
teamSchema.methods.addMember = function (memberData) {
  const exists = this.members.find(
    (m) => m.email.toLowerCase() === memberData.email.toLowerCase(),
  );

  if (exists) {
    throw new Error("Member already exists in team");
  }

  this.members.push({
    ...memberData,
    email: memberData.email.toLowerCase(),
  });
};

// Mark member as joined (links to User or Member ObjectId)
teamSchema.methods.markMemberJoined = function (email, memberId, firstName, lastName) {
  const member = this.members.find((m) => m.email === email.toLowerCase());

  if (!member) {
    throw new Error("Member not found");
  }

  member.user = memberId; // Can be User or Member ObjectId
  member.status = "joined";
  member.joinedAt = new Date();
  
  // Update name from registered user (was empty during invite)
  if (firstName) member.firstName = firstName;
  if (lastName) member.lastName = lastName;
};

// Remove member
teamSchema.methods.removeMember = function (email) {
  this.members = this.members.filter((m) => m.email !== email.toLowerCase());
};

// Remove all members
teamSchema.methods.removeAllMembers = function () {
  this.members = [];
};

// ===============================
// EXPORT
// ===============================
module.exports = mongoose.model("Team", teamSchema);
