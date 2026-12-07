const mongoose = require("mongoose");
const { Schema } = mongoose;

const userSchema = new Schema({
  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
  },
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  avatar: String,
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
  myRides: [{
    type: Schema.Types.ObjectId,
    ref: "Booking",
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
    licenseNumber: {
      type: String,
      trim: true,
    },
  },
}, { timestamps: true });

module.exports = mongoose.model("user", userSchema);
