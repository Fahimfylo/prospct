const Voucher = require("../models/Voucher");
const SpecialDeal = require("../models/SpecialDeal");
const User = require("../models/User");
const Plan = require("../models/Plans");
const Subscription = require("../models/Subscription");
const CreditLedger = require("../models/CreditLedger");
const VoucherRedemptionLog = require("../models/VoucherRedemptionLog");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

async function matchDeal(payload) {
  const planCodes = payload?.plan?.codes || payload?.plan_codes;
  const price = payload?.pricing?.amount || payload?.pricing?.priceUSD;

  if (planCodes) {
    const deal = await SpecialDeal.findOne({ codes: planCodes, isActive: true }).lean();
    if (deal) return deal;
  }

  if (price) {
    return SpecialDeal.findOne({ priceUSD: price, isActive: true }).lean();
  }

  return null;
}

async function resolveDealFromVoucher(voucher) {
  let deal = null;
  if (voucher.payload) {
    deal = await matchDeal(voucher.payload);
  }
  if (!deal) {
    deal = await SpecialDeal.findOne({ code: (voucher.voucherCode || "").split("-")[0], isActive: true }).lean();
  }
  return deal;
}

function grantCreditsToUser(user, deal) {
  const increments = {};
  const emailCredits = deal.emailCredits || 0;
  const phoneCredits = deal.phoneCredits || 0;
  const verificationCredits = deal.verificationCredits || 0;
  const exportCredits = deal.exportCredits || 0;
  const maxCredits = Math.max(emailCredits, phoneCredits, verificationCredits, exportCredits);

  if (maxCredits > 0) {
    increments["credits.emailCredits.current"] = emailCredits || maxCredits;
    increments["credits.emailCredits.max"] = emailCredits || maxCredits;
    increments["credits.phoneCredits.current"] = phoneCredits || maxCredits;
    increments["credits.phoneCredits.max"] = phoneCredits || maxCredits;
    increments["credits.verificationCredits.current"] = verificationCredits || maxCredits;
    increments["credits.verificationCredits.max"] = verificationCredits || maxCredits;
  }
  if (exportCredits > 0 || maxCredits > 0) {
    increments["credits.exportCredits.current"] = exportCredits || maxCredits;
    increments["credits.exportCredits.max"] = exportCredits || maxCredits;
  }
  const dealName = deal.description || deal.code || "";
  return User.findByIdAndUpdate(
    user._id,
    {
      $inc: increments,
      $set: {
        redeemedDeal: dealName,
        planType: "custom",
        "limits.csvEnrichment": true,
        "limits.technologyFilter": true,
        "limits.jobPostingFilter": true,
        "limits.revenueFilter": true,
        "limits.fundingFilter": true,
        "limits.basicIntegrations": true,
        "limits.jobChangeFilter": true,
        "limits.duplicateControl": true,
        "limits.hubspotIntegration": true,
        "limits.salesforceIntegration": true,
        "limits.jobChangeTracking": true,
      },
    },
    { new: true }
  );
}

async function logCreditLedger(userId, deal) {
  const entries = [];
  const emailCredits = deal.emailCredits || 0;
  const phoneCredits = deal.phoneCredits || 0;
  const verificationCredits = deal.verificationCredits || 0;
  const exportCredits = deal.exportCredits || 0;
  const maxCredits = Math.max(emailCredits, phoneCredits, verificationCredits, exportCredits);

  if (maxCredits > 0) {
    entries.push({ userId, creditType: "EMAIL", transactionType: "PURCHASE", amount: emailCredits || maxCredits, balanceAfter: emailCredits || maxCredits, referenceId: `voucher-${deal.code}` });
    entries.push({ userId, creditType: "PHONE", transactionType: "PURCHASE", amount: phoneCredits || maxCredits, balanceAfter: phoneCredits || maxCredits, referenceId: `voucher-${deal.code}` });
    entries.push({ userId, creditType: "VERIFICATION", transactionType: "PURCHASE", amount: verificationCredits || maxCredits, balanceAfter: verificationCredits || maxCredits, referenceId: `voucher-${deal.code}` });
    entries.push({ userId, creditType: "EXPORT", transactionType: "PURCHASE", amount: exportCredits || maxCredits, balanceAfter: exportCredits || maxCredits, referenceId: `voucher-${deal.code}` });
  }
  if (entries.length > 0) {
    await CreditLedger.insertMany(entries);
  }
}

async function validateVoucher(voucherCode) {
  const voucher = await Voucher.findOne({ voucherCode: voucherCode.trim() });
  if (!voucher) {
    return { valid: false, message: "Invalid voucher code." };
  }

  if (voucher.redeemedBy) {
    return { valid: false, message: "This voucher has already been redeemed." };
  }

  if (voucher.expiresAt && new Date(voucher.expiresAt) < new Date()) {
    return { valid: false, message: "This voucher has expired." };
  }

  const deal = await resolveDealFromVoucher(voucher);
  if (!deal) {
    return { valid: false, message: "No matching offer found for this voucher." };
  }

  if (!deal.isActive) {
    return { valid: false, message: "The offer associated with this voucher is no longer active." };
  }

  if (deal.expiresAt && new Date(deal.expiresAt) < new Date()) {
    return { valid: false, message: "The offer associated with this voucher has expired." };
  }

  if (deal.maxRedeems > 0 && deal.timesRedeemed >= deal.maxRedeems) {
    return { valid: false, message: "The offer associated with this voucher has reached its usage limit." };
  }

  const dealEmail = deal.emailCredits || 0;
  const dealPhone = deal.phoneCredits || 0;
  const dealVerification = deal.verificationCredits || 0;
  const dealExport = deal.exportCredits || 0;
  const equalCredits = Math.max(dealEmail, dealPhone, dealVerification, dealExport);

  return {
    valid: true,
    voucher,
    deal: {
      _id: deal._id,
      code: deal.code,
      description: deal.description,
      discount: deal.discount,
      priceUSD: deal.priceUSD,
      originalPriceUSD: deal.originalPriceUSD,
      emailCredits: equalCredits,
      phoneCredits: equalCredits,
      verificationCredits: equalCredits,
      exportCredits: equalCredits,
      emailSeats: deal.emailSeats,
      timesRedeemed: deal.timesRedeemed,
      maxRedeems: deal.maxRedeems,
    },
  };
}

const voucherRedeemController = {
  validateVoucher: async (req, res) => {
    try {
      const { code } = req.params;
      if (!code) {
        return res.status(400).json({ success: false, message: "Voucher code is required." });
      }

      const result = await validateVoucher(code);
      if (!result.valid) {
        return res.status(400).json({ success: false, message: result.message });
      }

      return res.status(200).json({
        success: true,
        message: "Voucher is valid.",
        deal: result.deal,
      });
    } catch (error) {
      console.error("Error validating voucher:", error);
      return res.status(500).json({ success: false, message: "Error validating voucher." });
    }
  },

  redeemVoucher: async (req, res) => {
    try {
      const { code } = req.body;
      const userId = req.user?.id || req.user?._id;

      if (!code) {
        return res.status(400).json({ success: false, message: "Voucher code is required." });
      }
      if (!userId) {
        return res.status(401).json({ success: false, message: "Authentication required." });
      }

      const result = await validateVoucher(code);
      if (!result.valid) {
        await VoucherRedemptionLog.create({
          voucherCode: code,
          userId,
          status: "failed",
          source: "redeem",
          errorMessage: result.message,
          ip: req.ip,
          userAgent: req.headers["user-agent"] || "",
        });
        return res.status(400).json({ success: false, message: result.message });
      }

      const { voucher, deal } = result;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ success: false, message: "User not found." });
      }

      await grantCreditsToUser(user, deal);
      await logCreditLedger(userId, deal);

      voucher.redeemedBy = userId;
      voucher.redeemedAt = new Date();
      await voucher.save();

      await SpecialDeal.findByIdAndUpdate(deal._id, { $inc: { timesRedeemed: 1 } });

      const respEmail = deal.emailCredits || 0;
      const respPhone = deal.phoneCredits || 0;
      const respVerification = deal.verificationCredits || 0;
      const respExport = deal.exportCredits || 0;
      const equalGranted = Math.max(respEmail, respPhone, respVerification, respExport);

      await VoucherRedemptionLog.create({
        voucherCode: code,
        voucherId: voucher._id,
        userId,
        status: "success",
        source: "redeem",
        credits: {
          emailCredits: equalGranted,
          phoneCredits: equalGranted,
          verificationCredits: equalGranted,
          exportCredits: equalGranted,
          emailSeats: deal.emailSeats,
        },
        ip: req.ip,
        userAgent: req.headers["user-agent"] || "",
      });

      return res.status(200).json({
        success: true,
        message: "Voucher redeemed successfully! Credits have been added to your account.",
        credits: {
          emailCredits: equalGranted,
          phoneCredits: equalGranted,
          verificationCredits: equalGranted,
          exportCredits: equalGranted,
        },
      });
    } catch (error) {
      console.error("Error redeeming voucher:", error);
      return res.status(500).json({ success: false, message: "Error redeeming voucher." });
    }
  },

  registerAndRedeem: async (req, res) => {
    try {
      const { email, firstName, lastName, password, company, voucherCode } = req.body;

      if (!email || !firstName || !lastName || !password || !voucherCode) {
        return res.status(400).json({
          success: false,
          message: "Email, first name, last name, password, and voucher code are required.",
        });
      }

      const existingUser = await User.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        await VoucherRedemptionLog.create({
          voucherCode,
          email,
          status: "failed",
          source: "register-and-redeem",
          errorMessage: "Account already exists",
          ip: req.ip,
          userAgent: req.headers["user-agent"] || "",
        });
        return res.status(400).json({ success: false, message: "An account with this email already exists. Please log in instead." });
      }

      const result = await validateVoucher(voucherCode);
      if (!result.valid) {
        await VoucherRedemptionLog.create({
          voucherCode,
          email,
          status: "failed",
          source: "register-and-redeem",
          errorMessage: result.message,
          ip: req.ip,
          userAgent: req.headers["user-agent"] || "",
        });
        return res.status(400).json({ success: false, message: result.message });
      }

      const { voucher, deal } = result;

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const freePlan = await Plan.findOne({ name: "Free", status: "active" });
      if (!freePlan) {
        return res.status(400).json({ success: false, message: "Free plan is not configured." });
      }

      const newUser = new User({
        email: email.toLowerCase(),
        company: company || "",
        firstName,
        lastName,
        countryCode: "+1",
        phone: "",
        password: hashedPassword,
        isVerified: true,
        invitedBy: null,
        credits: {
          emailCredits: { current: 0, max: 0 },
          phoneCredits: { current: 0, max: 0 },
          verificationCredits: { current: 0, max: 0 },
          exportCredits: { current: 0, max: 0 },
        },
        plan: freePlan._id,
        subscription: null,
      });

      const savedUser = await newUser.save();
      await Plan.findByIdAndUpdate(freePlan._id, { $addToSet: { assigned: email.toLowerCase() } });

      const startDate = new Date();
      const endDate = new Date(startDate);
      endDate.setFullYear(endDate.getFullYear() + 100);

      const newSubscription = new Subscription({
        user: savedUser._id,
        plan: freePlan._id,
        planModel: "Plan",
        startDate,
        endDate,
        status: "active",
        billingCycle: "lifetime",
      });

      const savedSubscription = await newSubscription.save();
      savedUser.subscription = savedSubscription._id;
      await savedUser.save();

      await grantCreditsToUser(savedUser, deal);
      await logCreditLedger(savedUser._id, deal);

      voucher.redeemedBy = savedUser._id;
      voucher.redeemedAt = new Date();
      await voucher.save();

      await SpecialDeal.findByIdAndUpdate(deal._id, { $inc: { timesRedeemed: 1 } });

      const regEmail = deal.emailCredits || 0;
      const regPhone = deal.phoneCredits || 0;
      const regVerification = deal.verificationCredits || 0;
      const regExport = deal.exportCredits || 0;
      const regGranted = Math.max(regEmail, regPhone, regVerification, regExport);

      await VoucherRedemptionLog.create({
        voucherCode,
        voucherId: voucher._id,
        userId: savedUser._id,
        email,
        status: "success",
        source: "register-and-redeem",
        credits: {
          emailCredits: regGranted,
          phoneCredits: regGranted,
          verificationCredits: regGranted,
          exportCredits: regGranted,
          emailSeats: deal.emailSeats,
        },
        ip: req.ip,
        userAgent: req.headers["user-agent"] || "",
      });

      const jwtToken = jwt.sign(
        { userId: savedUser._id },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );

      savedUser.token = jwtToken;
      await savedUser.save();

      return res.status(201).json({
        success: true,
        message: "Account created and voucher redeemed successfully!",
        accessToken: jwtToken,
        user: {
          _id: savedUser._id,
          email: savedUser.email,
          firstName: savedUser.firstName,
          lastName: savedUser.lastName,
        },
        credits: {
          emailCredits: regGranted,
          phoneCredits: regGranted,
          verificationCredits: regGranted,
          exportCredits: regGranted,
        },
      });
    } catch (error) {
      console.error("Error in register and redeem:", error);
      return res.status(500).json({ success: false, message: "Error creating account and redeeming voucher." });
    }
  },
};

module.exports = voucherRedeemController;
