const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema(
  {
    roleName: { type: String, required: true, trim: true },
    roleCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    description: { type: String, trim: true, default: null },
    permissions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Permission' }],
    isSystemRole: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

roleSchema.index({ roleCode: 1 });
roleSchema.index({ isActive: 1 });

module.exports = mongoose.model('Role', roleSchema);
