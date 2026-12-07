process.env.NODE_ENV = 'test';
process.env.SECRET_KEY = 'renify-integration-test-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../app');
const { createToken } = require('../middleware/auth');
const userModel = require('../models/user.model');
const vehiclesModel = require('../models/vehicles.model');
const BookingModel = require('../models/bookings.model');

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

test('GET / sets Helmet headers and reports degraded when DB is disconnected', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, mongoose.connection.readyState === 1 ? 200 : 503);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    const body = await res.json();
    assert.equal(body.message, 'Renify API is running');
    assert.ok(['ok', 'degraded'].includes(body.status));
});

test('protected routes reject requests without a JWT (401)', async () => {
    const checks = [
        fetch(`${baseUrl}/user/id/507f1f77bcf86cd799439011`),
        fetch(`${baseUrl}/provider/my-vehicles`, { method: 'POST' }),
        fetch(`${baseUrl}/addvehicle`, { method: 'POST' }),
        fetch(`${baseUrl}/admin/stats`),
    ];
    const responses = await Promise.all(checks);
    for (const res of responses) {
        assert.equal(res.status, 401);
    }
});

test('non-admin user cannot access /admin/stats (403)', async (t) => {
    const customerId = '507f1f77bcf86cd799439011';
    const token = createToken({ _id: customerId, email: 'cust@example.com', role: 'user' }, 'user');

    t.mock.method(userModel, 'findById', () => ({
        select: async () => ({ _id: customerId, email: 'cust@example.com', role: 'user' }),
    }));

    const res = await fetch(`${baseUrl}/admin/stats`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 403);
});

test('user A cannot read or mutate user B profile or rides (403 IDOR)', async () => {
    const userA = '507f1f77bcf86cd799439011';
    const userB = '507f1f77bcf86cd799439022';
    const tokenA = createToken({ _id: userA, email: 'a@example.com', role: 'user' }, 'user');

    const profileRes = await fetch(`${baseUrl}/user/id/${userB}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(profileRes.status, 403);

    const ridesRes = await fetch(`${baseUrl}/user/myrides/${userB}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(ridesRes.status, 403);
});

test('customer role cannot post to /addvehicle (403)', async () => {
    const customerId = '507f1f77bcf86cd799439011';
    const token = createToken({ _id: customerId, email: 'cust@example.com', role: 'user' }, 'user');

    const res = await fetch(`${baseUrl}/addvehicle`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 403);
});

test('provider B cannot update provider A vehicle (403 IDOR)', async (t) => {
    const providerA = '507f1f77bcf86cd799439033';
    const providerB = '507f1f77bcf86cd799439044';
    const vehicleId = '507f1f77bcf86cd799439055';
    const tokenB = createToken({ _id: providerB, email: 'b@example.com', role: 'provider' }, 'provider');

    t.mock.method(vehiclesModel, 'findById', async () => ({
        _id: vehicleId,
        providerId: providerA,
    }));

    const res = await fetch(`${baseUrl}/vehicles/update/${vehicleId}`, {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenB}`,
        },
        body: JSON.stringify({ rentPerDay: 999 }),
    });
    assert.equal(res.status, 403);
});

test('owner provider update strips protected fields like providerId and bookings', async (t) => {
    const providerA = '507f1f77bcf86cd799439033';
    const vehicleId = '507f1f77bcf86cd799439055';
    const tokenA = createToken({ _id: providerA, email: 'a@example.com', role: 'provider' }, 'provider');

    t.mock.method(vehiclesModel, 'findById', async () => ({
        _id: vehicleId,
        providerId: providerA,
    }));

    let capturedUpdate;
    t.mock.method(vehiclesModel, 'findByIdAndUpdate', (_id, update) => {
        capturedUpdate = update;
        return {
            populate: async () => ({ _id: vehicleId, ...update }),
        };
    });

    const res = await fetch(`${baseUrl}/vehicles/update/${vehicleId}`, {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`,
        },
        body: JSON.stringify({
            rentPerDay: 1500,
            providerId: '507f1f77bcf86cd799439099',
            bookings: ['hijacked'],
        }),
    });

    assert.equal(res.status, 200);
    assert.deepEqual(capturedUpdate, { rentPerDay: 1500 });
});

test('non-owner cannot cancel another user booking (403 IDOR)', async (t) => {
    const intruderId = '507f1f77bcf86cd799439077';
    const token = createToken({ _id: intruderId, email: 'intruder@example.com', role: 'user' }, 'user');

    t.mock.method(BookingModel, 'findById', () => ({
        select: async () => ({
            user: '507f1f77bcf86cd799439011',
            provider: '507f1f77bcf86cd799439033',
        }),
    }));

    const res = await fetch(`${baseUrl}/user/cancelBooking/507f1f77bcf86cd799439088`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 403);
});

test('auth and booking validators reject malformed inputs with 400', async () => {
    const signupRes = await fetch(`${baseUrl}/user/sign-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: 'u1',
            name: 'User One',
            email: 'not-an-email',
            password: '123',
        }),
    });
    assert.equal(signupRes.status, 400);

    const token = createToken({ _id: '507f1f77bcf86cd799439011', email: 'u1@example.com', role: 'user' }, 'user');
    const bookingRes = await fetch(`${baseUrl}/user/bookVehicle`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: '', startDate: '' }),
    });
    assert.equal(bookingRes.status, 400);
});
