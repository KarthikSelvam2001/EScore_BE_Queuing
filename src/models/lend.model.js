const mongoose = require('mongoose');
const { fileUrl } = require('../utils/fileUrl');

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
      enum: ['pending', 'completed', 'overdue'],
      default: 'pending',
    },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Return full URL for gstBillFile on every response
lendSchema.set('toJSON', {
  transform: (doc, ret) => {
    if (ret.gstBillFile) ret.gstBillFile = fileUrl(ret.gstBillFile);
    return ret;
  },
});

module.exports = mongoose.model('Lend', lendSchema);
