const mongoose = require('mongoose');
const BookingModel = require('../models/bookings.model');
const vehiclesModel = require('../models/vehicles.model');
const userModel = require('../models/user.model');
const { calculateRentalQuote } = require('./pricing');

/**
 * Validates vehicle availability, rental window, and overlap, returning a quote or error status.
 */
async function validateBookingEligibility({ vehicleId, startDate, endDate, session = null }) {
    const vehicleQuery = session
        ? vehiclesModel.findOneAndUpdate(
              { _id: vehicleId, availability: true },
              { $inc: { __v: 1 } },
              { new: true, session }
          )
        : vehiclesModel.findById(vehicleId);

    const vehicle = await vehicleQuery;
    if (!vehicle || !vehicle.availability) {
        const exists = vehicle || (await vehiclesModel.exists({ _id: vehicleId }).session(session));
        return {
            error: exists
                ? { status: 409, message: 'Vehicle is currently paused by the owner' }
                : { status: 404, message: 'Vehicle not found' },
        };
    }

    const quote = calculateRentalQuote(startDate, endDate, vehicle);
    if (quote.error) {
        return { error: { status: 400, message: quote.error } };
    }

    if (quote.startDate.getTime() < Date.now() - 5 * 60 * 1000) {
        return { error: { status: 400, message: 'Start date cannot be in the past.' } };
    }

    const overlapQuery = BookingModel.exists({
        vehicle: vehicleId,
        status: { $in: ['Booked', 'Ongoing'] },
        startDate: { $lt: quote.endDate },
        endDate: { $gt: quote.startDate },
    });
    const overlappingBooking = session
        ? await overlapQuery.session(session)
        : await overlapQuery;

    if (overlappingBooking) {
        return {
            error: { status: 409, message: 'Vehicle is already booked for the selected dates' },
        };
    }

    return { vehicle, quote };
}

/**
 * Atomically creates a confirmed booking inside a MongoDB transaction.
 */
async function executeBookingTransaction({
    vehicleId,
    userId,
    startDate,
    endDate,
    bookingDate,
    passCode,
    paymentMetadata = {},
}) {
    const session = await mongoose.startSession();
    try {
        let createdBooking;
        let abortError;

        await session.withTransaction(async () => {
            const { vehicle, quote, error } = await validateBookingEligibility({
                vehicleId,
                startDate,
                endDate,
                session,
            });
            if (error) {
                abortError = error;
                throw new Error(error.message);
            }

            const user = await userModel.findById(userId).session(session);
            if (!user) {
                abortError = { status: 404, message: 'User not found' };
                throw new Error(abortError.message);
            }

            const resolvedPassCode = passCode || Math.floor(1000 + Math.random() * 9000);

            const [booking] = await BookingModel.create(
                [
                    {
                        user: userId,
                        vehicle: vehicleId,
                        provider: vehicle.providerId,
                        bookingDate: bookingDate || new Date(),
                        startDate: quote.startDate,
                        endDate: quote.endDate,
                        journeyTime: quote.journeyTime,
                        cost: quote.cost,
                        passCode: resolvedPassCode,
                        ...paymentMetadata,
                    },
                ],
                { session }
            );

            vehicle.bookings.push(booking._id);
            await vehicle.save({ session });

            user.myRides.push(booking._id);
            await user.save({ session });

            createdBooking = booking;
        });

        if (abortError) {
            return { error: abortError };
        }
        return { booking: createdBooking };
    } catch (err) {
        if (
            err.message === 'Vehicle is currently paused by the owner' ||
            err.message === 'Vehicle Not Available' ||
            err.message === 'Vehicle is already booked for the selected dates'
        ) {
            return { error: { status: 409, message: err.message } };
        }
        if (
            err.message.includes('Rental duration') ||
            err.message.includes('Invalid start or end date') ||
            err.message.includes('Start date cannot be in the past')
        ) {
            return { error: { status: 400, message: err.message } };
        }
        if (err.message === 'Vehicle not found' || err.message === 'User not found') {
            return { error: { status: 404, message: err.message } };
        }
        if (err.code === 11000) {
            return { error: { status: 409, message: 'Duplicate payment reference.' } };
        }
        return { error: { status: 500, message: err.message } };
    } finally {
        await session.endSession();
    }
}

module.exports = {
    validateBookingEligibility,
    executeBookingTransaction,
};
