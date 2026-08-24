const mongoose = require('mongoose');

const recipientSchema = new mongoose.Schema(
  {
    userId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    readAt:  { type: Date, default: null },
  },
  { _id: false }
);

const helpQuerySchema = new mongoose.Schema(
  {
    queryId: { type: String, unique: true, trim: true },
    message: { type: String, required: true, trim: true },
    raisedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recipients: { type: [recipientSchema], default: [] },
    // Always includes SUPER_ADMIN — tracked separately for clarity
    superAdminRead: { type: Date, default: null },
    isResolved: { type: Boolean, default: false },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
helpQuerySchema.index({ raisedBy: 1, createdAt: -1 });
helpQuerySchema.index({ 'recipients.userId': 1 });
helpQuerySchema.index({ superAdminRead: 1 });
helpQuerySchema.index({ isResolved: 1, createdAt: -1 });

module.exports = mongoose.model('HelpQuery', helpQuerySchema);
