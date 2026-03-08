// controllers/teamController.js
const Team = require("../models/Team");
const User = require("../models/User");
const jwt = require("jsonwebtoken");

const teamController = {
  // 1️⃣ Create a new team
  createTeam: async (req, res) => {
    try {
      const { name } = req.body;
      if (!name)
        return res.status(400).json({ error: "Team name is required" });

      const team = await Team.create({
        owner: req.user._id,
        name,
        members: [],
      });

      res.status(201).json(team);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },

  // 2️⃣ Generate Invite Link
  generateInviteLink: async (req, res) => {
    try {
      const { teamId } = req.body;

      if (!teamId)
        return res.status(400).json({ error: "Team ID is required" });

      const team = await Team.findById(teamId);
      if (!team) return res.status(404).json({ error: "Team not found" });

      // Create JWT token with teamId
      const token = jwt.sign({ teamId }, process.env.JWT_SECRET, {
        expiresIn: "7d",
      });

      // Build invite link
      const clientUrl = process.env.CLIENT_URL || `${req.protocol}://${req.get("host")}`;
      const inviteLink = `${clientUrl}/team/join/${token}`;

      res.status(200).json({ inviteLink });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },

  // 3️⃣ Join team after clicking invite link
  joinTeam: async (req, res) => {
    try {
      const { token } = req.params;
      if (!token)
        return res.status(400).json({ error: "Invite token is required" });

      // Decode token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const { teamId } = decoded;

      const team = await Team.findById(teamId);
      if (!team) return res.status(404).json({ error: "Team not found" });

      // Check if user is already a member
      const existingMember = team.members.find(
        (m) => m.user?.toString() === req.user._id.toString(),
      );

      if (existingMember) {
        return res
          .status(400)
          .json({ error: "You are already a member of this team" });
      }

      // Add user as member
      const memberUser = await User.findById(req.user._id);

      const newMember = {
        user: memberUser._id,
        firstName: memberUser.firstName,
        lastName: memberUser.lastName,
        company: memberUser.company,
        mobile: memberUser.mobile,
        countryCode: memberUser.countryCode,
        email: memberUser.email,
        role: "member",
        status: "joined",
      };

      team.members.push(newMember);
      await team.save();

      res.status(200).json({ message: "Joined team successfully", team });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },

  // 4️⃣ Get all teams for logged-in user (owner or member)
  getUserTeams: async (req, res) => {
    try {
      const teams = await Team.find({
        $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
      }).populate(
        "members.user",
        "firstName lastName email company mobile countryCode role",
      );

      res.status(200).json(teams);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },

  // 5️⃣ Remove a member from a team
  removeMember: async (req, res) => {
    try {
      const { teamId, memberId } = req.params;

      const team = await Team.findById(teamId);
      if (!team) return res.status(404).json({ error: "Team not found" });

      // Only owner can remove
      if (team.owner.toString() !== req.user._id.toString()) {
        return res
          .status(403)
          .json({ error: "Only the team owner can remove members" });
      }

      team.members = team.members.filter((m) => m._id.toString() !== memberId);
      await team.save();

      res.status(200).json({ message: "Member removed successfully" });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
};

module.exports = teamController;
