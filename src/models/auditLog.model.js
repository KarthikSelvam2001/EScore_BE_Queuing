const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'create',
        'update',
        'delete',
        'status_change',
        'role_change',
        'permission_change',
        'organization_change',
        'login',
        'logout',
        'register',
        'forgot_password',
        'reset_password',
        'change_password',
        'settings_update',
        'otp_request',
        'credit_score_view',
        'query_create',
        'query_resolve',
        'payment_add',
        'payment_update',
        'payment_delete',
        'refresh_token',
      ],
    },
    module: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    oldData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    newData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    ipAddress: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ module: 1, action: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
