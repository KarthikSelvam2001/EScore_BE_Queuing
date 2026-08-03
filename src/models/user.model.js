const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { AUTH } = require('../utils/constants');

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
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      default: null,
    },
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
    isActive: { type: Boolean, default: true },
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

  obj.shop =
    obj.shopId && typeof obj.shopId === 'object'
      ? { _id: obj.shopId._id, name: obj.shopId.name }
      : obj.shopId ?? null;
  delete obj.shopId;

  return obj;
};

module.exports = mongoose.model('User', userSchema);
