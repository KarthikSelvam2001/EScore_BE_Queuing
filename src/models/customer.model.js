const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    mobileNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    otp: {
      code:      { type: String, default: null },
      expiresAt: { type: Date,   default: null },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Customer', customerSchema);
