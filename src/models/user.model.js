const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { AUTH } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    mobileNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      default: null,
    },
    refreshTokens: {
      type: [String],
      default: [],
    },
    otp: {
      code: { type: String, default: null },
      expiresAt: { type: Date, default: null },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    settings: {
      isDark: { type: Boolean, default: false },
      fontFamily: { type: String, default: 'Inter' },
      fontSize: { type: Number, default: 14 },
      colorCode: { type: String, default: '#25D366' },
      brightness: { type: Number, default: 100 },
      isDefault: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, AUTH.BCRYPT_ROUNDS);
});

userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshTokens;
  delete obj.otp;

  obj.role =
    obj.roleId && typeof obj.roleId === 'object'
      ? { _id: obj.roleId._id, roleName: obj.roleId.roleName, roleCode: obj.roleId.roleCode }
      : obj.roleId ?? null;
  delete obj.roleId;

  obj.organization =
    obj.organizationId && typeof obj.organizationId === 'object'
      ? { _id: obj.organizationId._id, name: obj.organizationId.name, code: obj.organizationId.code }
      : obj.organizationId ?? null;
  delete obj.organizationId;

  return obj;
};

module.exports = mongoose.model('User', userSchema);
