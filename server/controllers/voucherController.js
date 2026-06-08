const crypto = require('crypto');
const Voucher = require('../models/Voucher');
const SpecialDeal = require('../models/SpecialDeal');

// Utility to generate a random voucher code, e.g., PROSPCT-AB12CD34
function generateVoucherCode(prefix) {
  const p = prefix || 'PROSPCT';
  return `${p}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Finds a matching SpecialDeal by plan codes, with optional price cross-check.
 */
async function matchDeal(payload) {
  const planCodes = payload?.plan?.codes || payload?.plan_codes;
  const price = payload?.pricing?.amount || payload?.pricing?.priceUSD;

  if (!planCodes) return null;

  // Match by codes first (each deal tier has a unique codes value)
  const deal = await SpecialDeal.findOne({ codes: planCodes, isActive: true }).lean();
  if (deal) return deal;

  // Fallback: match by price if codes didn't match
  if (price) {
    return SpecialDeal.findOne({ priceUSD: price, isActive: true }).lean();
  }

  return null;
}

/**
 * Handles voucher generation requests.
 * Expects payload as defined in redeem-request.md.
 * Idempotent: if a voucher already exists for the provided invoice number (or client request id), returns the existing voucher.
 */
async function generateVoucher(req, res) {
  // Optional API key validation (X-Api-Key header)
  const requiredApiKey = process.env.VOUCHER_API_KEY;
  if (requiredApiKey) {
    const providedKey = req.headers['x-api-key'];
    if (providedKey !== requiredApiKey) {
      return res.status(401).json({ message: 'Invalid API key' });
    }
  }
  try {
    const payload = req.body;
    // Extract invoiceNumber (nested or flat)
    const invoiceNumber = payload?.payment?.invoice_number || payload?.invoice_number;
    if (!invoiceNumber) {
      return res.status(400).json({ message: 'invoice_number is required' });
    }

    // Idempotency check – use invoiceNumber as unique key
    let voucher = await Voucher.findOne({ invoiceNumber });
    if (voucher) {
      // Return existing voucher (idempotent response)
      const deal = voucher.payload ? await matchDeal(voucher.payload).catch(() => null) : null;
      return res.status(200).json({
        success: true,
        code: voucher.voucherCode,
        deal_code: deal?.code || null,
        voucher: {
          code: voucher.voucherCode,
          deal_code: deal?.code || null,
          plan_codes: payload?.plan?.codes || payload?.plan_codes || 1,
          redeem_url: `${process.env.FRONTEND_URL || 'https://app.prospct.io'}/redeem?code=${voucher.voucherCode}`,
          expires_at: voucher.expiresAt,
        },
        order_id: invoiceNumber,
        message: 'Voucher generated successfully (idempotent)',
      });
    }

    // Match payload against available special deals
    const deal = await matchDeal(payload);
    const prefix = deal?.code || 'PROSPCT';
    const planCodes = payload?.plan?.codes || payload?.plan_codes || deal?.codes || 1;

    // Generate unique voucher code (deal prefix for traceability)
    let voucherCode;
    for (let attempts = 0; attempts < 5; attempts++) {
      voucherCode = generateVoucherCode(prefix);
      // eslint-disable-next-line no-await-in-loop
      const existing = await Voucher.findOne({ voucherCode });
      if (!existing) break;
    }
    if (!voucherCode) {
      return res.status(500).json({ message: 'Failed to generate unique voucher code' });
    }

    // Create voucher document
    voucher = await Voucher.create({
      voucherCode,
      invoiceNumber,
      payload,
      expiresAt: deal?.expiresAt || null,
    });

    return res.status(200).json({
      success: true,
      code: voucher.voucherCode,
      deal_code: deal?.code || null,
      voucher: {
        code: voucher.voucherCode,
        deal_code: deal?.code || null,
        plan_codes: planCodes,
        redeem_url: `${process.env.FRONTEND_URL || 'https://app.prospct.io'}/redeem?code=${voucher.voucherCode}`,
        expires_at: voucher.expiresAt,
      },
      order_id: invoiceNumber,
      message: deal ? `Voucher generated for deal ${deal.code}` : 'Voucher generated successfully',
    });
  } catch (err) {
    console.error('Error generating voucher:', err);
    return res.status(500).json({ message: err.message });
  }
}

/**
 * Lists all voucher generation requests (admin-only).
 */
async function listVouchers(req, res) {
  try {
    const { page = 1, limit = 20 } = req.query;
    const pageNumber = parseInt(page, 10);
    const limitNumber = parseInt(limit, 10);
    const skip = (pageNumber - 1) * limitNumber;

    const [vouchers, totalCount] = await Promise.all([
      Voucher.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),
      Voucher.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      vouchers,
      totalCount,
      totalPages: Math.ceil(totalCount / limitNumber),
      currentPage: pageNumber,
    });
  } catch (err) {
    console.error('Error listing vouchers:', err);
    return res.status(500).json({ message: err.message });
  }
}

module.exports = { generateVoucher, listVouchers };
