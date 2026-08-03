const User = require('../models/user.model');

class UserRepository {
  findById(id) {
    return User.findById(id)
      .populate({ path: 'roleId', populate: { path: 'permissions' } })
      .populate('shopId');
  }

  findByPrimaryMobile(number) {
    return User.findOne({ mobileNumbers: { $elemMatch: { number, isPrimary: true } } });
  }

  findByAnyMobile(number) {
    return User.findOne({ 'mobileNumbers.number': number });
  }

  // Login: match primary mobile
  findByMobileForAuth(number) {
    return User.findOne({ mobileNumbers: { $elemMatch: { number, isPrimary: true } } })
      .populate({ path: 'roleId', populate: { path: 'permissions' } })
      .populate('shopId');
  }

  findByRefreshToken(token) {
    return User.findOne({ refreshTokens: token }).populate('roleId').populate('shopId');
  }

  findAll(filter = {}) {
    return User.find(filter).populate('roleId').populate('shopId').sort({ createdAt: -1 });
  }

  create(data) {
    return new User(data).save();
  }

  updateById(id, data) {
    return User.findByIdAndUpdate(id, data, { new: true, runValidators: true })
      .populate('roleId')
      .populate('shopId');
  }

  updateStatus(id, isActive) {
    return User.findByIdAndUpdate(id, { isActive }, { new: true })
      .populate({ path: 'roleId', populate: { path: 'permissions' } })
      .populate('shopId');
  }

  softDeleteById(id) {
    return User.findByIdAndUpdate(id, { isActive: false }, { new: true });
  }

  updateOtp(primaryMobile, code, expiresAt) {
    return User.findOneAndUpdate(
      { mobileNumbers: { $elemMatch: { number: primaryMobile, isPrimary: true } } },
      { otp: { code, expiresAt } },
      { new: true }
    );
  }

  clearOtp(primaryMobile) {
    return User.findOneAndUpdate(
      { mobileNumbers: { $elemMatch: { number: primaryMobile, isPrimary: true } } },
      { otp: { code: null, expiresAt: null } },
      { new: true }
    );
  }

  updatePassword(primaryMobile, hashedPassword) {
    return User.findOneAndUpdate(
      { mobileNumbers: { $elemMatch: { number: primaryMobile, isPrimary: true } } },
      { password: hashedPassword },
      { new: true }
    );
  }

  addRefreshToken(userId, token) {
    return User.findByIdAndUpdate(userId, { $push: { refreshTokens: token } }, { new: true });
  }

  removeRefreshToken(userId, token) {
    return User.findByIdAndUpdate(userId, { $pull: { refreshTokens: token } }, { new: true });
  }

  clearAllRefreshTokens(userId) {
    return User.findByIdAndUpdate(userId, { $set: { refreshTokens: [] } }, { new: true });
  }

  updateSettings(userId, update) {
    return User.findByIdAndUpdate(userId, { $set: update }, { new: true })
      .populate('roleId')
      .populate('shopId');
  }
}

module.exports = new UserRepository();
