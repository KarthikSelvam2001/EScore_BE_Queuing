const mongoose = require('mongoose');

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

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: null },
    aadhaarNumber: { type: String, trim: true, default: null },
    mobileNumbers: { type: [mobileSchema], default: [] },
    addresses: { type: [addressSchema], default: [] },
    otp: {
      code: { type: String, default: null },
      expiresAt: { type: Date, default: null },
    },
    pendingLend: {
      lendAmount: { type: Number, default: null },
      endDate: { type: Date, default: null },
      remarks: { type: String, default: null },
      hasGst: { type: Boolean, default: false },
      gstInvoiceNumber: { type: String, default: null },
      gstBillFile: { type: String, default: null },
      createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', default: null },
    },
    pendingPayment: {
      lendId:  { type: mongoose.Schema.Types.ObjectId, ref: 'Lend', default: null },
      amount:  { type: Number, default: null },
      remarks: { type: String, default: null },
      paidAt:  { type: Date, default: null },
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
customerSchema.index({ 'mobileNumbers.number': 1 });
customerSchema.index({ 'mobileNumbers.isPrimary': 1, 'mobileNumbers.number': 1 });
customerSchema.index({ aadhaarNumber: 1 });
customerSchema.index({ userId: 1 });

// Helper to get primary mobile
customerSchema.methods.getPrimaryMobile = function () {
  const primary = this.mobileNumbers.find((m) => m.isPrimary);
  return primary?.number ?? this.mobileNumbers[0]?.number ?? null;
};

module.exports = mongoose.model('Customer', customerSchema);
