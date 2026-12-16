process.env.NODE_ENV = 'test';
process.env.SECRET_KEY = 'renify-integration-test-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../app');
const { createToken } = require('../middleware/auth');
const BookingModel = require('../models/bookings.model');
const vehiclesModel = require('../models/vehicles.model');
const userModel = require('../models/user.model');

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

test('GET /vehicles/:vid/schedule returns non-PII schedule slots and active return time', async (t) => {
    const vehicleId = '507f1f77bcf86cd799439055';
    const now = Date.now();
    const activeStart = new Date(now - 60 * 60 * 1000).toISOString();
    const activeEnd = new Date(now + 4 * 60 * 60 * 1000).toISOString();
    const futureStart = new Date(now + 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(now + 48 * 60 * 60 * 1000).toISOString();

    const mockedSlots = [
        { _id: 'b1', startDate: activeStart, endDate: activeEnd, status: 'Ongoing' },
        { _id: 'b2', startDate: futureStart, endDate: futureEnd, status: 'Booked' },
    ];

    t.mock.method(BookingModel, 'find', () => ({
        select: (fields) => {
            assert.equal(fields, 'startDate endDate status');
            return {
                sort: () => ({
                    lean: async () => mockedSlots,
                }),
            };
        },
    }));

    const res = await fetch(`${baseUrl}/vehicles/${vehicleId}/schedule`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.bookings.length, 2);
    assert.equal(body.isCurrentlyBooked, true);
    assert.equal(body.currentReturnDate, activeEnd);
});

test('bookVehicle rejects overlapping bookings (409) and allows non-overlapping back-to-back bookings (201)', async (t) => {
    const userId = '507f1f77bcf86cd799439011';
    const vehicleId = '507f1f77bcf86cd799439055';
    const providerId = '507f1f77bcf86cd799439033';
    const token = createToken({ _id: userId, email: 'cust@example.com', role: 'user' }, 'user');

    const vehicleDoc = {
        _id: vehicleId,
        providerId,
        availability: true,
        rentPerDay: 1000,
        rentPerHour: 100,
        bookings: [],
        save: async () => {},
    };
    const userDoc = {
        _id: userId,
        myRides: [],
        save: async () => {},
    };

    const fakeSession = {
        withTransaction: async (fn) => fn(),
        endSession: async () => {},
    };
    t.mock.method(mongoose, 'startSession', async () => fakeSession);
    t.mock.method(vehiclesModel, 'findOneAndUpdate', async (_q, update) => {
        // Confirm bookVehicle does NOT flip availability to false
        assert.equal(update.$set, undefined);
        return vehicleDoc;
    });
    t.mock.method(userModel, 'findById', () => ({
        session: async () => userDoc,
    }));

    const startFuture = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
    const endFuture = new Date(Date.now() + 96 * 60 * 60 * 1000).toISOString();

    // Case 1: Overlap detected -> 409
    t.mock.method(BookingModel, 'exists', () => ({
        session: async () => ({ _id: 'existing-booking' }),
    }));

    const overlapRes = await fetch(`${baseUrl}/user/bookVehicle`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: vehicleId, startDate: startFuture, endDate: endFuture }),
    });
    assert.equal(overlapRes.status, 409);

    // Case 2: Non-overlapping window -> 201 and keeps availability: true
    t.mock.method(BookingModel, 'exists', () => ({
        session: async () => null,
    }));
    t.mock.method(BookingModel, 'create', async (docs) => [
        { _id: 'new-booking-id', ...docs[0] },
    ]);

    const okRes = await fetch(`${baseUrl}/user/bookVehicle`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: vehicleId, startDate: startFuture, endDate: endFuture }),
    });
    assert.equal(okRes.status, 201);
    const okBody = await okRes.json();
    assert.equal(okBody.booking.cost, 1000);
    assert.equal(vehicleDoc.availability, true);
});
