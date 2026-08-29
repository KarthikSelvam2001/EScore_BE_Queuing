const mongoose = require('mongoose');
const { fileUrl } = require('../utils/fileUrl');

const paymentSchema = new mongoose.Schema(
  {
    amount:    { type: Number, required: true },
    remarks:   { type: String, trim: true, default: null },
    paidAt:    { type: Date, default: Date.now },
    paidBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isDeleted: { type: Boolean, default: false },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    deletedAt: { type: Date, default: null },
  },
  { _id: true }
);

const lendSchema = new mongoose.Schema(
  {
    lendId: { type: String, unique: true, trim: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      default: null,
    },
    lendAmount: { type: Number, required: true },
    endDate: { type: Date, required: true },
    remarks: { type: String, trim: true, default: null },
    hasGst: { type: Boolean, default: false },
    gstInvoiceNumber: { type: String, trim: true, default: null },
    gstBillFile: { type: String, trim: true, default: null },
    confirmed: { type: Boolean, required: true },
    status: {
      type: String,
      enum: ['pending', 'partially_paid', 'closed', 'overdue'],
      default: 'pending',
    },
    isDeleted: { type: Boolean, default: false },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    deletedAt: { type: Date, default: null },
    payments:  { type: [paymentSchema], default: [] },
  },
  { timestamps: true }
);

// Virtuals: total (alias), totalPaid and balance (active payments only)
lendSchema.virtual('total').get(function () {
  return this.lendAmount;
});

lendSchema.virtual('totalPaid').get(function () {
  if (!Array.isArray(this.payments)) return 0;
  return this.payments
    .filter((p) => !p.isDeleted)
    .reduce((sum, p) => sum + p.amount, 0);
});

lendSchema.virtual('balance').get(function () {
  return Math.max(0, (this.lendAmount ?? 0) - this.totalPaid);
});

// Return full URL for gstBillFile on every response; strip deleted payments
lendSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    if (ret.gstBillFile) ret.gstBillFile = fileUrl(ret.gstBillFile);
    if (Array.isArray(ret.payments))
      ret.payments = ret.payments.filter((p) => !p.isDeleted);
    delete ret.id;
    return ret;
  },
});

// ── Indexes ───────────────────────────────────────────────────────────────────
lendSchema.index({ customerId: 1, isDeleted: 1 });
lendSchema.index({ shopId: 1, isDeleted: 1 });
lendSchema.index({ createdBy: 1, isDeleted: 1 });
lendSchema.index({ status: 1, isDeleted: 1 });
lendSchema.index({ endDate: 1, status: 1, isDeleted: 1 });
lendSchema.index({ createdAt: -1, isDeleted: 1 });

module.exports = mongoose.model('Lend', lendSchema);
