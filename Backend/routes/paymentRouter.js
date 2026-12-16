const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../middleware/auth');
const { validateBooking } = require('../middleware/validators');
const {
    getPaymentConfig,
    createOrder,
    verifyAndBook,
    razorpayWebhook,
} = require('../Controllers/payment.controller');

router.get('/config', getPaymentConfig);
router.post('/create-order', verifyToken, requireRole('user', 'admin'), validateBooking, createOrder);
router.post('/verify-and-book', verifyToken, requireRole('user', 'admin'), validateBooking, verifyAndBook);
router.post('/webhook', razorpayWebhook);

module.exports = router;
