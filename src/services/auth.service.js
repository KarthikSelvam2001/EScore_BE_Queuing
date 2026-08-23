const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const smsService = require('./sms.service');
const auditLogService = require('./auditLog.service');
const config = require('../config/env.config');
const { AUTH, MESSAGES, ROLES } = require('../utils/constants');

class AuthService {
  // ─── Shop Helper ─────────────────────────────────────────────────────────────

  async _attachExtras(user, safeUser) {
    if (user.roleId?.roleCode === ROLES.SHOP_OWNER) {
      const mappings = await userShopRepository.findByUserId(user._id);
      safeUser.shops = mappings.map((m) => m.shopId).filter(Boolean);
    }
    const chain = await userRepository.findAncestorChain(user._id);
    safeUser.hierarchyCreatedBy = chain.map((u) => ({
      _id: u._id,
      name: u.name,
      mobileNumbers: u.mobileNumbers,
      role: u.roleId && typeof u.roleId === 'object'
        ? { _id: u.roleId._id, roleName: u.roleId.roleName, roleCode: u.roleId.roleCode }
        : null,
    }));
    return safeUser;
  }

  // ─── Token Helpers ───────────────────────────────────────────────────────────

  _generateAccessToken(payload) {
    return jwt.sign(payload, config.JWT_SECRET, { expiresIn: AUTH.ACCESS_TOKEN_EXPIRY });
  }

  _generateRefreshToken(payload) {
    return jwt.sign(payload, config.JWT_REFRESH_SECRET, {
      expiresIn: AUTH.REFRESH_TOKEN_EXPIRY,
    });
  }

  _generateOtp() {
    const min = Math.pow(10, AUTH.OTP_LENGTH - 1);
    const max = Math.pow(10, AUTH.OTP_LENGTH) - 1;
    return crypto.randomInt(min, max).toString();
  }

  _otpExpiresAt() {
    return new Date(Date.now() + AUTH.OTP_EXPIRY_MINUTES * 60 * 1000);
  }

  // ─── Register ────────────────────────────────────────────────────────────────

  async register(data) {
    const primaryMobile = data.mobileNumbers?.find((m) => m.isPrimary)?.number;
    if (primaryMobile) {
      const byMobile = await userRepository.findByPrimaryMobile(primaryMobile);
      if (byMobile) throw Object.assign(new Error(MESSAGES.DUPLICATE_MOBILE), { statusCode: 409 });
    }
    data.isFirst = false;
    const user = await userRepository.create(data);
    auditLogService.log({ userId: user._id, action: 'register', module: 'auth', newData: { mobileNumbers: data.mobileNumbers } });
    return user.toSafeObject();
  }

  // ─── Login ───────────────────────────────────────────────────────────────────

  async login(mobileNumber, password) {
    const user = await userRepository.findByMobileForAuth(mobileNumber);
    if (!user) throw Object.assign(new Error(MESSAGES.INVALID_CREDENTIALS), { statusCode: 401 });

    const isMatch = await user.comparePassword(password);
    if (!isMatch) throw Object.assign(new Error(MESSAGES.INVALID_CREDENTIALS), { statusCode: 401 });

    if (!user.isActive) throw Object.assign(new Error(MESSAGES.ACCOUNT_INACTIVE), { statusCode: 403 });

    const payload = {
      sub: user._id,
      mobileNumber,
      roleCode: user.roleId?.roleCode ?? null,
      shopId: user.shopId?._id ?? user.shopId ?? null,
    };
    const accessToken = this._generateAccessToken(payload);
    const refreshToken = this._generateRefreshToken(payload);

    await userRepository.addRefreshToken(user._id, refreshToken);
    auditLogService.log({ userId: user._id, action: 'login', module: 'auth', newData: { mobileNumber } });
    const safeUser = await this._attachExtras(user, user.toSafeObject());
    return { accessToken, refreshToken, user: safeUser };
  }

  // ─── Refresh Token ───────────────────────────────────────────────────────────

  async refreshToken(token) {
    let decoded;
    try {
      decoded = jwt.verify(token, config.JWT_REFRESH_SECRET);
    } catch {
      throw Object.assign(new Error(MESSAGES.INVALID_REFRESH_TOKEN), { statusCode: 401 });
    }

    const user = await userRepository.findByRefreshToken(token);
    if (!user) throw Object.assign(new Error(MESSAGES.INVALID_REFRESH_TOKEN), { statusCode: 401 });
    if (!user.isActive) throw Object.assign(new Error(MESSAGES.ACCOUNT_INACTIVE), { statusCode: 403 });

    // Rotate refresh token
    const payload = {
      sub: user._id,
      mobileNumber: user.getPrimaryMobile(),
      roleCode: user.roleId?.roleCode ?? null,
      shopId: user.shopId?._id ?? user.shopId ?? null,
    };
    const newAccessToken = this._generateAccessToken(payload);
    const newRefreshToken = this._generateRefreshToken(payload);

    await userRepository.removeRefreshToken(user._id, token);
    await userRepository.addRefreshToken(user._id, newRefreshToken);
    auditLogService.log({ userId: user._id, action: 'refresh_token', module: 'auth', newData: { tokenRotated: true } });
    const safeUser = await this._attachExtras(user, user.toSafeObject());
    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: safeUser,
    };
  }

  // ─── Forgot Password ─────────────────────────────────────────────────────────

  async forgotPassword(mobileNumber) {
    const user = await userRepository.findByPrimaryMobile(mobileNumber);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    const otp = this._generateOtp();
    const expiresAt = this._otpExpiresAt();

    await userRepository.updateOtp(mobileNumber, otp, expiresAt);
    await smsService.sendOtp(mobileNumber, otp);
    auditLogService.log({ userId: user._id, action: 'forgot_password', module: 'auth', newData: { mobileNumber } });
    return { message: MESSAGES.OTP_SENT };
  }

  // ─── Verify OTP ──────────────────────────────────────────────────────────────

  async verifyOtp(mobileNumber, otp) {
    const user = await userRepository.findByPrimaryMobile(mobileNumber);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    if (otp === AUTH.STATIC_OTP && ['development', 'test'].includes(process.env.NODE_ENV)) {
      await userRepository.clearOtp(mobileNumber);
      return { message: MESSAGES.OTP_VERIFIED };
    }

    if (!user.otp?.code) {
      throw Object.assign(new Error(MESSAGES.INVALID_OTP), { statusCode: 400 });
    }

    if (new Date() > user.otp.expiresAt) {
      throw Object.assign(new Error(MESSAGES.OTP_EXPIRED), { statusCode: 400 });
    }

    if (user.otp.code !== otp) {
      throw Object.assign(new Error(MESSAGES.INVALID_OTP), { statusCode: 400 });
    }

    await userRepository.clearOtp(mobileNumber);
    return { message: MESSAGES.OTP_VERIFIED };
  }

  // ─── Reset Password ──────────────────────────────────────────────────────────

  async resetPassword(mobileNumber, newPassword) {
    const user = await userRepository.findByPrimaryMobile(mobileNumber);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) throw Object.assign(new Error(MESSAGES.SAME_PASSWORD), { statusCode: 400 });

    const hashed = await bcrypt.hash(newPassword, AUTH.BCRYPT_ROUNDS);
    await userRepository.updatePassword(mobileNumber, hashed);
    await userRepository.setIsFirst(user._id, false);
    auditLogService.log({ userId: user._id, action: 'reset_password', module: 'auth', newData: { mobileNumber } });
    return { message: MESSAGES.PASSWORD_RESET_SUCCESS };
  }

  // ─── Change Password ─────────────────────────────────────────────────────────

  async changePassword(mobileNumber, oldPassword, newPassword) {
    const user = await userRepository.findByPrimaryMobile(mobileNumber);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    const isMatch = await user.comparePassword(oldPassword);
    if (!isMatch)
      throw Object.assign(new Error(MESSAGES.OLD_PASSWORD_INCORRECT), { statusCode: 400 });

    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) throw Object.assign(new Error(MESSAGES.SAME_PASSWORD), { statusCode: 400 });

    const hashed = await bcrypt.hash(newPassword, AUTH.BCRYPT_ROUNDS);
    await userRepository.updatePassword(mobileNumber, hashed);
    await userRepository.setIsFirst(user._id, false);
    auditLogService.log({ userId: user._id, action: 'change_password', module: 'auth', newData: { mobileNumber } });
    return { message: MESSAGES.CHANGE_PASSWORD_SUCCESS };
  }

  // ─── Logout ──────────────────────────────────────────────────────────────────

  async logout(userId, refreshToken) {
    if (refreshToken) {
      await userRepository.removeRefreshToken(userId, refreshToken);
    } else {
      await userRepository.clearAllRefreshTokens(userId);
    }
    auditLogService.log({ userId, action: 'logout', module: 'auth', newData: { loggedOut: true } });
    return { message: MESSAGES.LOGOUT_SUCCESS, accessToken: null, refreshToken: null };
  }

  // ─── Validate Access Token ───────────────────────────────────────────────────

  async validateToken(token) {
    let decoded;
    try {
      decoded = jwt.verify(token, config.JWT_SECRET);
    } catch {
      throw Object.assign(new Error(MESSAGES.INVALID_TOKEN), { statusCode: 401 });
    }

    const user = await userRepository.findById(decoded.sub);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    const safeUser = await this._attachExtras(user, user.toSafeObject());
    return { valid: true, user: safeUser };
  }
}

module.exports = new AuthService();
