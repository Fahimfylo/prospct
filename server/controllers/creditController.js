const User = require("../models/User");
const CreditLedger = require("../models/CreditLedger");
const mongoose = require("mongoose");

const CREDIT_TYPE_MAP = {
  email: "emailCredits",
  phone: "phoneCredits",
  export: "exportCredits",
  verification: "verificationCredits",
};

const CREDIT_TYPE_ENUM = {
  email: "EMAIL",
  phone: "PHONE",
  export: "EXPORT",
  verification: "VERIFICATION",
};

const creditsController = {
  /**
   * Deduct credits atomically with race-condition protection
   * Uses MongoDB $gte check in query to prevent negative balances
   * Records all transactions in CreditLedger for audit trail
   */
  deductCredits: async (req, res) => {
    // CRITICAL: Always deduct from workspace owner, never from member account
    const userId = req.workspaceOwner;
    const session = await mongoose.startSession();

    try {
      let { type, quantity = 1, metadata = {} } = req.body;

      // 1. STRICT VALIDATION: Prevent negative balance exploit
      quantity = parseInt(quantity, 10);
      if (!userId || !type || isNaN(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
        return res.status(400).json({ 
          error: "INVALID_PARAMETERS",
          message: "Invalid parameters. Quantity must be a positive integer." 
        });
      }

      const creditField = CREDIT_TYPE_MAP[type];
      const creditEnum = CREDIT_TYPE_ENUM[type];
      
      if (!creditField) {
        return res.status(400).json({ 
          error: "INVALID_CREDIT_TYPE",
          message: "Invalid credit type" 
        });
      }

      session.startTransaction();

      // Get current user state within transaction
      const user = await User.findById(userId).session(session);
      if (!user) {
        await session.abortTransaction();
        return res.status(404).json({ 
          error: "USER_NOT_FOUND",
          message: "User not found" 
        });
      }

      const currentBalance = user.credits[creditField].current || 0;

      if (currentBalance < quantity) {
        await session.abortTransaction();
        return res.status(400).json({ 
          error: "INSUFFICIENT_FUNDS",
          message: "Insufficient credits",
          details: {
            required: quantity,
            available: currentBalance,
            shortfall: quantity - currentBalance,
            type: type
          }
        });
      }

      // 2. ATOMIC DEDUCTION
      const fieldPath = `credits.${creditField}.current`;
      const updatedUser = await User.findOneAndUpdate(
        { _id: userId, [fieldPath]: { $gte: quantity } },
        { $inc: { [fieldPath]: -quantity } },
        { new: true, session, runValidators: true }
      );
      
      if (!updatedUser) {
        await session.abortTransaction();
        return res.status(400).json({ 
          error: "CONCURRENT_CONFLICT",
          message: "Concurrent transaction conflict or balance changed. Please retry." 
        });
      }

      // 3. RECORD IN LEDGER (Audit Trail)
      await CreditLedger.create([{
        userId,
        creditType: creditEnum,
        transactionType: "DEDUCTION",
        amount: -quantity,
        balanceAfter: currentBalance - quantity,
        balanceType: "TOTAL",
        metadata: { ...metadata, totalDeducted: quantity },
        createdAt: new Date()
      }], { session });

      await session.commitTransaction();

      res.status(200).json({ 
        message: "Credits deducted successfully", 
        deducted: {
          total: quantity
        },
        remaining: {
          current: currentBalance - quantity,
          total: currentBalance - quantity
        }
      });

    } catch (error) {
      await session.abortTransaction();
      console.error("[CREDIT DEDUCTION ERROR]", error);
      res.status(500).json({ 
        error: "INTERNAL_ERROR",
        message: "Something went wrong during credit deduction." 
      });
    } finally {
      session.endSession();
    }
  },

  /**
   * Get user credit balances with ledger history
   */
  getCredits: async (req, res) => {
    try {
      // Credits belong to workspace owner - members see owner's credits
      const userId = req.workspaceOwner;
      const { type, limit = 50 } = req.query;

      const user = await User.findById(userId).select("credits");
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Build response with simplified structure
      const response = {
        email: {
          current: user.credits.emailCredits.current || 0,
          total: user.credits.emailCredits.current || 0,
          max: user.credits.emailCredits.max
        },
        phone: {
          current: user.credits.phoneCredits.current || 0,
          total: user.credits.phoneCredits.current || 0,
          max: user.credits.phoneCredits.max
        },
        verification: {
          current: user.credits.verificationCredits.current || 0,
          total: user.credits.verificationCredits.current || 0,
          max: user.credits.verificationCredits.max
        },
        export: {
          current: user.credits.exportCredits.current || 0,
          total: user.credits.exportCredits.current || 0,
          max: user.credits.exportCredits.max
        }
      };

      // Optionally fetch recent ledger entries
      let ledgerHistory = null;
      if (type && CREDIT_TYPE_ENUM[type]) {
        ledgerHistory = await CreditLedger.find({
          userId,
          creditType: CREDIT_TYPE_ENUM[type]
        })
        .sort({ createdAt: -1 })
        .limit(parseInt(limit, 10))
        .select("-__v");
      }

      res.status(200).json({
        credits: type ? response[type] : response,
        ledgerHistory: ledgerHistory || undefined
      });

    } catch (error) {
      console.error("[GET CREDITS ERROR]", error);
      res.status(500).json({ error: "Failed to fetch credits" });
    }
  },

  /**
   * Get historical credit balances by rolling back ledger transactions
   * from the current real-time balance.
   */
  getUsageHistory: async (req, res) => {
    try {
      // Usage history belongs to workspace owner
      const userId = req.workspaceOwner;
      const { endDate } = req.query;
      
      const user = await User.findById(userId).select("credits");
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const emailTotal = user.credits.emailCredits.current || 0;
      const phoneTotal = user.credits.phoneCredits.current || 0;
      
      const end = endDate ? new Date(endDate) : new Date();
      end.setHours(23, 59, 59, 999);
      
      const start = new Date(end);
      start.setDate(start.getDate() - 9); // 10 days total window
      start.setHours(0, 0, 0, 0);

      // Fetch all ledgers within the 10 day window
      const ledgers = await CreditLedger.find({
        userId,
        createdAt: { $gte: start }
      }).sort({ createdAt: 1 });

      const dailyChanges = {};
      ledgers.forEach(l => {
        const dateStr = l.createdAt.toISOString().split('T')[0];
        if (!dailyChanges[dateStr]) {
          dailyChanges[dateStr] = { email: 0, phone: 0 };
        }
        if (l.creditType === "EMAIL") dailyChanges[dateStr].email += l.amount;
        else if (l.creditType === "PHONE") dailyChanges[dateStr].phone += l.amount;
      });

      // Roll back balances from "now" to the exact end of our `endDate` window (if looking at history)
      const futureLedgers = await CreditLedger.find({
        userId,
        createdAt: { $gt: end } // Any transactions that happened AFTER our selected end date
      });
      
      let currentEmailBalance = emailTotal;
      let currentPhoneBalance = phoneTotal;
      
      futureLedgers.forEach(l => {
        if (l.creditType === "EMAIL") currentEmailBalance -= l.amount;
        else if (l.creditType === "PHONE") currentPhoneBalance -= l.amount;
      });

      // Reconstruct exactly 10 days backwards from `endDate`
      const history = [];
      let rollingEmail = currentEmailBalance;
      let rollingPhone = currentPhoneBalance;

      for (let i = 0; i < 10; i++) {
        const d = new Date(end);
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const displayDate = d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" });

        // Record the balance exactly at the end of this day
        history.unshift({
          date: displayDate,
          email: Math.max(0, rollingEmail),
          phone: Math.max(0, rollingPhone)
        });

        // Roll back the day's changes to calculate the opening balance for the previous day
        if (dailyChanges[dateStr]) {
          rollingEmail -= dailyChanges[dateStr].email;
          rollingPhone -= dailyChanges[dateStr].phone;
        }
      }

      res.status(200).json(history);

    } catch (error) {
      console.error("[GET USAGE HISTORY ERROR]", error);
      res.status(500).json({ error: "Failed to fetch usage history" });
    }
  }
};

module.exports = creditsController;
