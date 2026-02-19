// routes/teamRoutes.js
const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const teamController = require("../controllers/teamController");
const router = express.Router();

// 1️⃣ Create a new team
router.post("/", authMiddleware, teamController.createTeam);

// 2️⃣ Generate invite link for a team
router.post("/invite-link", authMiddleware, teamController.generateInviteLink);

// 3️⃣ Join a team via invite link
router.post("/join/:token", authMiddleware, teamController.joinTeam);

// 4️⃣ Get all teams for logged-in user (owner or member)
router.get("/", authMiddleware, teamController.getUserTeams);

// 5️⃣ Remove a member from a team
router.delete(
  "/member/:teamId/:memberId",
  authMiddleware,
  teamController.removeMember,
);

module.exports = router;
