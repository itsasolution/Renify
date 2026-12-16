const crypto = require('crypto');
const Razorpay = require('razorpay');

const isPaymentConfigured = () =>
    Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const getRazorpayClient = () => {
    if (!isPaymentConfigured()) {
        return null;
    }
    return new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
};

/**
 * Constant-time HMAC-SHA256 verification for Razorpay Checkout responses.
 */
const verifyPaymentSignature = (
    orderId,
    paymentId,
    signature,
    secret = process.env.RAZORPAY_KEY_SECRET
) => {
    if (!orderId || !paymentId || !signature || !secret) {
        return false;
    }

    const expected = crypto
        .createHmac('sha256', secret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(String(signature), 'utf8');
    if (expectedBuf.length !== providedBuf.length) {
        return false;
    }
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

/**
 * Constant-time HMAC-SHA256 verification for Razorpay webhook payloads.
 */
const verifyWebhookSignature = (
    rawBody,
    signature,
    webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
) => {
    if (!rawBody || !signature || !webhookSecret) {
        return false;
    }

    const expected = crypto
        .createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('hex');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(String(signature), 'utf8');
    if (expectedBuf.length !== providedBuf.length) {
        return false;
    }
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

module.exports = {
    isPaymentConfigured,
    getRazorpayClient,
    verifyPaymentSignature,
    verifyWebhookSignature,
};
