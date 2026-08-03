const mongoose = require('mongoose');

const lendSchema = new mongoose.Schema(
  {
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
      enum: ['pending', 'completed', 'overdue'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Lend', lendSchema);
