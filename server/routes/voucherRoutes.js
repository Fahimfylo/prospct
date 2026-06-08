const express = require('express');
const router = express.Router();
const voucherController = require('../controllers/voucherController');
const adminMiddleware = require('../middleware/adminMiddleware');

// POST /admin/special-deals/requests -> generate voucher (no auth, uses API key)
router.post('/', voucherController.generateVoucher);

// GET /admin/special-deals/requests -> list voucher requests (admin only)
router.get('/', adminMiddleware, voucherController.listVouchers);

module.exports = router;
