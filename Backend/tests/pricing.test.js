const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateRentalQuote, MIN_RENTAL_HOURS } = require('../utils/pricing');

test('rejects invalid start or end date', () => {
    const res = calculateRentalQuote('not-a-date', '2026-12-10T12:00:00Z', {
        rentPerDay: 1000,
        rentPerHour: 100,
    });
    assert.equal(res.error, 'Invalid start or end date.');
});

test(`rejects rentals shorter than ${MIN_RENTAL_HOURS} hours`, () => {
    const res = calculateRentalQuote(
        '2026-12-10T10:00:00Z',
        '2026-12-10T11:30:00Z',
        { rentPerDay: 1000, rentPerHour: 100 }
    );
    assert.match(res.error, /at least 2 hours/);
});

test('computes multi-day plus partial-hour cost using stored vehicle rates', () => {
    // 26.5 hours = 1 day (1200) + ceil(2.5) = 3 hours (3 * 150) => 1650
    const res = calculateRentalQuote(
        '2026-12-10T10:00:00Z',
        '2026-12-11T12:30:00Z',
        { rentPerDay: 1200, rentPerHour: 150 }
    );
    assert.equal(res.error, undefined);
    assert.equal(res.cost, 1650);
    assert.equal(res.journeyTime, '1 days 2 hours 30 minutes');
});

test('computes exact full-day cost without spurious hourly surcharge', () => {
    const res = calculateRentalQuote(
        '2026-12-10T10:00:00Z',
        '2026-12-12T10:00:00Z',
        { rentPerDay: 1000, rentPerHour: 100 }
    );
    assert.equal(res.error, undefined);
    assert.equal(res.cost, 2000);
    assert.equal(res.journeyTime, '2 days');
});
