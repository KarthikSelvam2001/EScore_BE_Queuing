const mongoose = require('mongoose');
const { fileUrl } = require('../utils/fileUrl');

const addressSchema = new mongoose.Schema(
  {
    address: { type: String, trim: true, default: null },
    pincode: { type: String, trim: true, default: null },
    city: { type: String, trim: true, default: null },
    state: { type: String, trim: true, default: null },
  },
  { _id: false }
);

const mobileSchema = new mongoose.Schema(
  {
    number: { type: String, trim: true, required: true },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const shopSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },          // Shop name
    personName: { type: String, required: true, trim: true },    // Owner's full name
    aadhaarNumber: { type: String, trim: true, default: null },
    shopLogo: { type: String, trim: true, default: null },
    mobileNumbers: { type: [mobileSchema], default: [] },
    addresses: { type: [addressSchema], default: [] },
    hasGst: { type: Boolean, default: false },
    gstNumber: { type: String, trim: true, default: null },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
shopSchema.index({ createdBy: 1, isDeleted: 1 });
shopSchema.index({ status: 1, isDeleted: 1 });
shopSchema.index({ 'mobileNumbers.number': 1 });
shopSchema.index({ name: 1 });

// Exclude soft-deleted documents by default
shopSchema.pre(/^find/, function () {
  if (!this.getOptions().withDeleted) {
    this.where({ isDeleted: false });
  }
});

// Return full URL for shopLogo on every response
shopSchema.set('toJSON', {
  transform: (doc, ret) => {
    if (ret.shopLogo) ret.shopLogo = fileUrl(ret.shopLogo);
    return ret;
  },
});

module.exports = mongoose.model('Shop', shopSchema);
