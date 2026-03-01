const User = require("../models/User");

const creditsController = {
  deductCredits: async (req, res) => {
    const userId = req.user.userId;

    try {
      const { type, quantity = 1 } = req.body;

      if (!userId || !type) {
        return res
          .status(400)
          .json({ message: "User ID and type are required" });
      }

      if (!["email", "phone", "export"].includes(type)) {
        return res.status(400).json({ error: "Invalid type" });
      }

      const user = await User.findOne({
        _id: userId,
      });

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Safe access for nested credit fields
      const creditCategory = user.credits && user.credits[`${type}Credits`];
      const currentCredits = (creditCategory && creditCategory.current !== undefined) ? creditCategory.current : 0;

      // Debugging log for the backend console
      //console.log(`[CREDIT CHECK] User: ${user.email}, Type: ${type}, Requested: ${quantity}, Available: ${currentCredits}`);

      if (currentCredits < quantity) {
        return res.status(400).json({ 
          message: "Insufficient credits",
          details: {
            requested: quantity,
            available: currentCredits,
            type: type
          }
        });
      }

      const updateFields = {};
      updateFields[`credits.${type}Credits.current`] = -quantity;

      await User.findOneAndUpdate({ _id: userId }, { $inc: updateFields });

      res.status(200).json({ message: "Credits deducted successfully", remaining: currentCredits - quantity });
    } catch (error) {
      console.error("[CREDIT DEDUCTION ERROR]", error);
      res.status(500).json({ error: "Something went wrong during credit deduction." });
    }
  },

  // Reset an user credit to default
};

module.exports = creditsController;
