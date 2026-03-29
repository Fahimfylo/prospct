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
    const userId = req.user.userId;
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

      // 2. ATOMIC DEDUCTION STRATEGY:
      // First try to deduct from freeBalance, then purchasedBalance if needed
      const freeField = `credits.${creditField}.freeBalance`;
      const purchasedField = `credits.${creditField}.purchasedBalance`;

      // Get current user state within transaction
      const user = await User.findById(userId).session(session);
      if (!user) {
        await session.abortTransaction();
        return res.status(404).json({ 
          error: "USER_NOT_FOUND",
          message: "User not found" 
        });
      }


      const freeBalance = user.credits[creditField].freeBalance || 0;
      const purchasedBalance = user.credits[creditField].purchasedBalance || 0;
      const legacyBalance = user.credits[creditField].current || 0;
      const totalBalance = freeBalance + purchasedBalance + legacyBalance;


      if (totalBalance < quantity) {
        await session.abortTransaction();
        return res.status(400).json({ 
          error: "INSUFFICIENT_FUNDS",
          message: "Insufficient credits",
          details: {
            required: quantity,
            available: totalBalance,
            freeBalance,
            purchasedBalance,
            legacyBalance,
            shortfall: quantity - totalBalance,
            type: type
          }
        });
      }

      let deductedFromFree = 0;
      let deductedFromPurchased = 0;

      // Deduct from freeBalance first, then purchasedBalance, then legacy current
      if (freeBalance >= quantity) {
        // All from free
        deductedFromFree = quantity;
        const updatedUser = await User.findOneAndUpdate(
          { _id: userId, [freeField]: { $gte: quantity } },
          { $inc: { [freeField]: -quantity } },
          { new: true, session, runValidators: true }
        );
        
        if (!updatedUser) {
          await session.abortTransaction();
          return res.status(400).json({ 
            error: "CONCURRENT_CONFLICT",
            message: "Concurrent transaction conflict. Please retry." 
          });
        }
      } else if ((freeBalance + purchasedBalance) >= quantity) {
        // Take all from free, remainder from purchased
        deductedFromFree = freeBalance;
        deductedFromPurchased = quantity - freeBalance;

        // Atomic update: deduct from both balances
        const updatedUser = await User.findOneAndUpdate(
          { 
            _id: userId, 
            [freeField]: { $gte: 0 },
            [purchasedField]: { $gte: deductedFromPurchased }
          },
          { 
            $inc: { 
              [freeField]: -deductedFromFree,
              [purchasedField]: -deductedFromPurchased
            } 
          },
          { new: true, session, runValidators: true }
        );

        if (!updatedUser) {
          await session.abortTransaction();
          return res.status(400).json({ 
            error: "CONCURRENT_CONFLICT",
            message: "Concurrent transaction conflict. Please retry." 
          });
        }
      } else {
        // Need to deduct from legacy current field as well
        deductedFromFree = freeBalance;
        deductedFromPurchased = purchasedBalance;
        const deductedFromLegacy = quantity - freeBalance - purchasedBalance;

        // Atomic update: deduct from all balances
        const updatedUser = await User.findOneAndUpdate(
          { 
            _id: userId, 
            [freeField]: { $gte: 0 },
            [purchasedField]: { $gte: 0 }
          },
          { 
            $inc: { 
              [freeField]: -deductedFromFree,
              [purchasedField]: -deductedFromPurchased,
              [`credits.${creditField}.current`]: -deductedFromLegacy
            } 
          },
          { new: true, session, runValidators: true }
        );

        if (!updatedUser) {
          await session.abortTransaction();
          return res.status(400).json({ 
            error: "CONCURRENT_CONFLICT",
            message: "Concurrent transaction conflict. Please retry." 
          });
        }
      }

      // 3. RECORD IN LEDGER (Audit Trail)
      const ledgerEntries = [];
      
      if (deductedFromFree > 0) {
        ledgerEntries.push({
          userId,
          creditType: creditEnum,
          transactionType: "DEDUCTION",
          amount: -deductedFromFree,
          balanceAfter: freeBalance - deductedFromFree,
          balanceType: "FREE",
          metadata: { ...metadata, from: "freeBalance", totalDeducted: quantity },
          createdAt: new Date()
        });
      }

      if (deductedFromPurchased > 0) {
        ledgerEntries.push({
          userId,
          creditType: creditEnum,
          transactionType: "DEDUCTION",
          amount: -deductedFromPurchased,
          balanceAfter: purchasedBalance - deductedFromPurchased,
          balanceType: "PURCHASED",
          metadata: { ...metadata, from: "purchasedBalance", totalDeducted: quantity },
          createdAt: new Date()
        });
      }

      if (ledgerEntries.length > 0) {
        await CreditLedger.insertMany(ledgerEntries, { session });
      }

      await session.commitTransaction();

      // Calculate remaining totals
      const remainingFree = freeBalance - deductedFromFree;
      const remainingPurchased = purchasedBalance - deductedFromPurchased;
      const remainingLegacy = legacyBalance - (quantity - deductedFromFree - deductedFromPurchased);
      const remainingTotal = remainingFree + remainingPurchased + Math.max(0, remainingLegacy);

      res.status(200).json({ 
        message: "Credits deducted successfully", 
        deducted: {
          total: quantity,
          fromFree: deductedFromFree,
          fromPurchased: deductedFromPurchased,
          fromLegacy: quantity - deductedFromFree - deductedFromPurchased
        },
        remaining: {
          freeBalance: remainingFree,
          purchasedBalance: remainingPurchased,
          legacyBalance: Math.max(0, remainingLegacy),
          total: remainingTotal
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
      const userId = req.user.userId;
      const { type, limit = 50 } = req.query;

      const user = await User.findById(userId).select("credits");
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Build response with total balances (including legacy current)
      const response = {
        email: {
          freeBalance: user.credits.emailCredits.freeBalance,
          purchasedBalance: user.credits.emailCredits.purchasedBalance,
          current: user.credits.emailCredits.current || 0,
          total: user.credits.emailCredits.freeBalance + user.credits.emailCredits.purchasedBalance + (user.credits.emailCredits.current || 0),
          max: user.credits.emailCredits.max
        },
        phone: {
          freeBalance: user.credits.phoneCredits.freeBalance,
          purchasedBalance: user.credits.phoneCredits.purchasedBalance,
          current: user.credits.phoneCredits.current || 0,
          total: user.credits.phoneCredits.freeBalance + user.credits.phoneCredits.purchasedBalance + (user.credits.phoneCredits.current || 0),
          max: user.credits.phoneCredits.max
        },
        verification: {
          freeBalance: user.credits.verificationCredits.freeBalance,
          purchasedBalance: user.credits.verificationCredits.purchasedBalance,
          current: user.credits.verificationCredits.current || 0,
          total: user.credits.verificationCredits.freeBalance + user.credits.verificationCredits.purchasedBalance + (user.credits.verificationCredits.current || 0),
          max: user.credits.verificationCredits.max
        },
        export: {
          freeBalance: user.credits.exportCredits.freeBalance,
          purchasedBalance: user.credits.exportCredits.purchasedBalance,
          current: user.credits.exportCredits.current || 0,
          total: user.credits.exportCredits.freeBalance + user.credits.exportCredits.purchasedBalance + (user.credits.exportCredits.current || 0),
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
      const userId = req.user.userId;
      const { endDate } = req.query;
      
      const user = await User.findById(userId).select("credits");
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const emailTotal = 
        (user.credits.emailCredits.freeBalance || 0) + 
        (user.credits.emailCredits.purchasedBalance || 0) + 
        (user.credits.emailCredits.current || 0);

      const phoneTotal = 
        (user.credits.phoneCredits.freeBalance || 0) + 
        (user.credits.phoneCredits.purchasedBalance || 0) + 
        (user.credits.phoneCredits.current || 0);
      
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
