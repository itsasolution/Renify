const mongoose = require('mongoose');
const { Schema } = mongoose;

const providerSchema = new Schema({
  avatar: String,
  role: {
    type: String,
    enum: ['provider', 'admin'],
    default: 'provider',
  },
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: true,
  },
  vehicles: [{
    type: Schema.Types.ObjectId,
    ref: 'Vehicle',
  }],
  address: String,
  mobileNumber: {
    type: String,
    trim: true,
  },
  documents: {
    aadharNumber: {
      type: String,
      trim: true,
    },
    licenseNumberPlate: {
      type: String,
      trim: true,
    },
  },
}, { timestamps: true });

module.exports = mongoose.model('Provider', providerSchema);
