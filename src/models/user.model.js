const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { AUTH } = require('../utils/constants');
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

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    profilePhoto: { type: String, trim: true, default: null },
    aadhaarNumber: { type: String, trim: true, default: null },
    mobileNumbers: { type: [mobileSchema], default: [] },
    addresses: { type: [addressSchema], default: [] },
    password: { type: String, required: true },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      default: null,
    },
    refreshTokens: { type: [String], default: [] },
    otp: {
      code: { type: String, default: null },
      expiresAt: { type: Date, default: null },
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
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    deletedAt: { type: Date, default: null },
    isFirst: { type: Boolean, default: true },
    settings: {
      isDark: { type: Boolean, default: false },
      fontFamily: { type: String, default: 'Inter' },
      fontSize: { type: Number, default: 14 },
      colorCode: { type: String, default: '#25D366' },
      brightness: { type: Number, default: 100 },
      isDefault: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
userSchema.index({ 'mobileNumbers.number': 1 });
userSchema.index({ 'mobileNumbers.isPrimary': 1, 'mobileNumbers.number': 1 });
userSchema.index({ roleId: 1, isDeleted: 1, isActive: 1 });
userSchema.index({ createdBy: 1, isDeleted: 1 });
userSchema.index({ isDeleted: 1, isActive: 1 });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, AUTH.BCRYPT_ROUNDS);
});

userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

userSchema.methods.getPrimaryMobile = function () {
  const primary = this.mobileNumbers.find((m) => m.isPrimary);
  return primary?.number ?? this.mobileNumbers[0]?.number ?? null;
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshTokens;
  delete obj.otp;
  if (obj.profilePhoto) obj.profilePhoto = fileUrl(obj.profilePhoto);

  obj.role =
    obj.roleId && typeof obj.roleId === 'object'
      ? {
          _id: obj.roleId._id,
          roleName: obj.roleId.roleName,
          roleCode: obj.roleId.roleCode,
          permissions: Array.isArray(obj.roleId.permissions)
            ? obj.roleId.permissions.map((p) =>
                typeof p === 'object' ? p.permissionCode : p
              ).filter(Boolean)
            : [],
        }
      : obj.roleId ?? null;
  delete obj.roleId;

  if (obj.createdBy && typeof obj.createdBy === 'object') {
    const cb = obj.createdBy;
    obj.createdBy = {
      _id: cb._id,
      name: cb.name,
      mobileNumbers: cb.mobileNumbers,
      role: cb.roleId && typeof cb.roleId === 'object'
        ? { _id: cb.roleId._id, roleName: cb.roleId.roleName, roleCode: cb.roleId.roleCode }
        : null,
    };
  }

  if (obj.updatedBy && typeof obj.updatedBy === 'object') {
    const ub = obj.updatedBy;
    obj.updatedBy = {
      _id: ub._id,
      name: ub.name,
      mobileNumbers: ub.mobileNumbers,
      role: ub.roleId && typeof ub.roleId === 'object'
        ? { _id: ub.roleId._id, roleName: ub.roleId.roleName, roleCode: ub.roleId.roleCode }
        : null,
    };
  }

  return obj;
};

module.exports = mongoose.model('User', userSchema);
