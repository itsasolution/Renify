const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true,
        index: true,
    },
    provider: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Provider',
        required: true,
        index: true,
    },
    cost: { type: Number, required: true, min: 0 },
    passCode: { type: Number, required: true },
    journeyTime: { type: String, required: true },
    vehicle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vehicle',
        required: true,
        index: true,
    },
    bookingDate: { type: Date, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
        type: String,
        enum: ['Booked', 'Completed', 'Ongoing'],
        default: 'Booked',
        index: true,
    },
    paymentStatus: {
        type: String,
        enum: ['Pending', 'Paid', 'NotRequired', 'Failed'],
        default: 'NotRequired',
    },
    paymentProvider: {
        type: String,
        enum: ['razorpay', 'none'],
        default: 'none',
    },
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true },
    paidAt: { type: Date },
}, { timestamps: true });

BookingSchema.index({ vehicle: 1, status: 1, startDate: 1, endDate: 1 });

module.exports = mongoose.models.Booking || mongoose.model('Booking', BookingSchema);
