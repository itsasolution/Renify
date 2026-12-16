const BookingModel = require('../models/bookings.model');
const {
    isPaymentConfigured,
    getRazorpayClient,
    verifyPaymentSignature,
    verifyWebhookSignature,
} = require('../utils/razorpay');
const {
    validateBookingEligibility,
    executeBookingTransaction,
} = require('../utils/bookingService');

/**
 * Exposes safe client-side Razorpay configuration without leaking secrets.
 */
const getPaymentConfig = (req, res) => {
    const enabled = isPaymentConfigured();
    return res.status(200).json({
        enabled,
        keyId: enabled ? process.env.RAZORPAY_KEY_ID : null,
        currency: 'INR',
    });
};

/**
 * Creates a server-priced Razorpay order after confirming vehicle slot availability.
 */
const createOrder = async (req, res) => {
    const razorpay = getRazorpayClient();
    if (!razorpay) {
        return res.status(503).json({ message: 'Payment gateway is not configured.' });
    }

    const { id, startDate, endDate } = req.body;
    const userId = req.user.id;

    try {
        const { quote, error } = await validateBookingEligibility({
            vehicleId: id,
            startDate,
            endDate,
        });
        if (error) {
            return res.status(error.status).json({ message: error.message });
        }

        const amountInPaise = Math.round(quote.cost * 100);
        if (amountInPaise < 100) {
            return res.status(400).json({ message: 'Order amount must be at least ₹1.' });
        }

        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: 'INR',
            receipt: `renify_${Date.now().toString(36)}`,
            notes: {
                vehicleId: String(id),
                userId: String(userId),
            },
        });

        return res.status(201).json({
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: process.env.RAZORPAY_KEY_ID,
            cost: quote.cost,
            journeyTime: quote.journeyTime,
        });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
};

/**
 * Verifies Razorpay HMAC signature and order ownership/amount before booking atomically.
 */
const verifyAndBook = async (req, res) => {
    const razorpay = getRazorpayClient();
    if (!razorpay) {
        return res.status(503).json({ message: 'Payment gateway is not configured.' });
    }

    const {
        id,
        userId: requestedUserId,
        bookingDate,
        passCode,
        startDate,
        endDate,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
    } = req.body;

    if (requestedUserId && requestedUserId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Access denied. Cannot book on behalf of another user.' });
    }
    const userId = req.user.role === 'admin' && requestedUserId ? requestedUserId : req.user.id;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ message: 'Missing Razorpay payment verification fields.' });
    }

    if (!verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
        return res.status(400).json({ message: 'Invalid payment signature.' });
    }

    try {
        const duplicatePayment = await BookingModel.exists({ razorpayPaymentId: razorpay_payment_id });
        if (duplicatePayment) {
            return res.status(409).json({ message: 'This payment has already been used for a booking.' });
        }

        const order = await razorpay.orders.fetch(razorpay_order_id);
        if (!order) {
            return res.status(400).json({ message: 'Razorpay order not found.' });
        }
        if (
            order.notes?.vehicleId &&
            (order.notes.vehicleId !== String(id) || order.notes.userId !== String(userId))
        ) {
            return res.status(403).json({ message: 'Payment order does not match this user or vehicle.' });
        }

        const { quote, error: eligibilityError } = await validateBookingEligibility({
            vehicleId: id,
            startDate,
            endDate,
        });
        if (eligibilityError) {
            return res.status(eligibilityError.status).json({ message: eligibilityError.message });
        }

        if (Number(order.amount) !== Math.round(quote.cost * 100)) {
            return res.status(400).json({ message: 'Payment amount does not match booking cost.' });
        }

        const { booking, error } = await executeBookingTransaction({
            vehicleId: id,
            userId,
            startDate,
            endDate,
            bookingDate,
            passCode,
            paymentMetadata: {
                paymentStatus: 'Paid',
                paymentProvider: 'razorpay',
                razorpayOrderId: razorpay_order_id,
                razorpayPaymentId: razorpay_payment_id,
                paidAt: new Date(),
            },
        });

        if (error) {
            return res.status(error.status).json({ message: error.message });
        }

        return res.status(201).json({ booking });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
};

/**
 * Handles asynchronous Razorpay webhooks secured with X-Razorpay-Signature.
 */
const razorpayWebhook = async (req, res) => {
    const signature = req.headers['x-razorpay-signature'];
    if (!verifyWebhookSignature(req.rawBody, signature)) {
        return res.status(400).json({ message: 'Invalid webhook signature.' });
    }

    try {
        const event = req.body?.event;
        const paymentEntity = req.body?.payload?.payment?.entity;
        const orderId = paymentEntity?.order_id;

        if (orderId && event === 'payment.captured') {
            await BookingModel.findOneAndUpdate(
                { razorpayOrderId: orderId },
                {
                    paymentStatus: 'Paid',
                    razorpayPaymentId: paymentEntity.id,
                    paidAt: new Date(),
                }
            );
        } else if (orderId && event === 'payment.failed') {
            await BookingModel.findOneAndUpdate(
                { razorpayOrderId: orderId },
                { paymentStatus: 'Failed' }
            );
        }

        return res.status(200).json({ received: true });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
};

module.exports = {
    getPaymentConfig,
    createOrder,
    verifyAndBook,
    razorpayWebhook,
};
