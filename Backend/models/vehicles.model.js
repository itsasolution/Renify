const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
  providerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Provider',
    required: true,
    index: true,
  },
  bookings: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
  }],
  images: [String],
  type: {
    type: String,
    required: true,
    enum: ['car', 'bike'],
    index: true,
  },
  brand: {
    type: String,
    required: true,
    trim: true,
  },
  model: {
    type: String,
    required: true,
    trim: true,
  },
  registrationNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
  },
  rentPerDay: {
    type: Number,
    required: true,
    min: 0,
  },
  rentPerHour: {
    type: Number,
    required: true,
    min: 0,
  },
  availability: {
    type: Boolean,
    default: true,
    index: true,
  },
  location: {
    type: String,
    trim: true,
  },
  city: {
    type: String,
    trim: true,
  },
  overallRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
  },
  reviews: [
    {
      user: String,
      date: { type: Date, default: Date.now },
      rating: { type: Number, default: 1, min: 1, max: 5 },
      text: String,
    },
  ],
}, { timestamps: true });

module.exports = mongoose.model('Vehicle', vehicleSchema);
