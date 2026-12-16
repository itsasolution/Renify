process.env.NODE_ENV = 'test';
process.env.SECRET_KEY = 'renify-integration-test-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');

const app = require('../app');
const { createToken } = require('../middleware/auth');
const BookingModel = require('../models/bookings.model');
const {
    verifyPaymentSignature,
    verifyWebhookSignature,
} = require('../utils/razorpay');

let server;
let baseUrl;

test.before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
});

test('verifyPaymentSignature validates HMAC-SHA256 and rejects tampered signatures', () => {
    const secret = 'rzp_test_secret_123';
    const orderId = 'order_ABC123';
    const paymentId = 'pay_XYZ789';
    const validSig = crypto
        .createHmac('sha256', secret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

    assert.equal(verifyPaymentSignature(orderId, paymentId, validSig, secret), true);
    assert.equal(verifyPaymentSignature(orderId, 'pay_TAMPERED', validSig, secret), false);
    assert.equal(verifyPaymentSignature(orderId, paymentId, 'bad_sig', secret), false);
});

test('verifyWebhookSignature validates raw payload signature', () => {
    const webhookSecret = 'whsec_test_123';
    const payload = Buffer.from(JSON.stringify({ event: 'payment.captured' }), 'utf8');
    const validSig = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');

    assert.equal(verifyWebhookSignature(payload, validSig, webhookSecret), true);
    assert.equal(verifyWebhookSignature(payload, 'invalid', webhookSecret), false);
});

test('GET /payment/config exposes enabled=false without Razorpay keys and never leaks secret', async () => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const res = await fetch(`${baseUrl}/payment/config`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { enabled: false, keyId: null, currency: 'INR' });
});

test('POST /payment/create-order returns 503 when payment gateway is unconfigured', async () => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const token = createToken({ _id: '507f1f77bcf86cd799439011', email: 'c@example.com', role: 'user' }, 'user');
    const res = await fetch(`${baseUrl}/payment/create-order`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
            id: '507f1f77bcf86cd799439055',
            startDate: new Date(Date.now() + 3600000).toISOString(),
            endDate: new Date(Date.now() + 18000000).toISOString(),
        }),
    });
    assert.equal(res.status, 503);
});

test('POST /user/bookVehicle returns 402 when Razorpay keys are configured', async () => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';

    try {
        const token = createToken({ _id: '507f1f77bcf86cd799439011', email: 'c@example.com', role: 'user' }, 'user');
        const res = await fetch(`${baseUrl}/user/bookVehicle`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                id: '507f1f77bcf86cd799439055',
                startDate: new Date(Date.now() + 3600000).toISOString(),
                endDate: new Date(Date.now() + 18000000).toISOString(),
            }),
        });
        assert.equal(res.status, 402);
    } finally {
        delete process.env.RAZORPAY_KEY_ID;
        delete process.env.RAZORPAY_KEY_SECRET;
    }
});

test('POST /payment/webhook verifies signature and updates booking status on payment.captured', async (t) => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_live_test';
    let updatedFilter;
    let updatedPatch;

    t.mock.method(BookingModel, 'findOneAndUpdate', async (filter, patch) => {
        updatedFilter = filter;
        updatedPatch = patch;
        return { _id: 'b1' };
    });

    try {
        const payload = JSON.stringify({
            event: 'payment.captured',
            payload: {
                payment: {
                    entity: {
                        id: 'pay_999',
                        order_id: 'order_888',
                    },
                },
            },
        });
        const sig = crypto
            .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
            .update(payload)
            .digest('hex');

        const badRes = await fetch(`${baseUrl}/payment/webhook`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-razorpay-signature': 'wrong_signature',
            },
            body: payload,
        });
        assert.equal(badRes.status, 400);

        const okRes = await fetch(`${baseUrl}/payment/webhook`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-razorpay-signature': sig,
            },
            body: payload,
        });
        assert.equal(okRes.status, 200);
        assert.deepEqual(updatedFilter, { razorpayOrderId: 'order_888' });
        assert.equal(updatedPatch.paymentStatus, 'Paid');
        assert.equal(updatedPatch.razorpayPaymentId, 'pay_999');
    } finally {
        delete process.env.RAZORPAY_WEBHOOK_SECRET;
    }
});
