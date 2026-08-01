const User = require('../models/user.model');

class UserRepository {
  findById(id) {
    return User.findById(id).populate({ path: 'roleId', populate: { path: 'permissions' } });
  }

  findByUsername(username) {
    return User.findOne({ username: username.toLowerCase() });
  }

  findByMobile(mobileNumber) {
    return User.findOne({ mobileNumber });
  }

  findByEmail(email) {
    return User.findOne({ email: email.toLowerCase() });
  }

  findByUsernameOrMobile(usernameOrMobile) {
    return User.findOne({
      $or: [{ username: usernameOrMobile.toLowerCase() }, { mobileNumber: usernameOrMobile }],
    })
      .populate('roleId')
      .populate('organizationId');
  }

  findByRefreshToken(token) {
    return User.findOne({ refreshTokens: token }).populate('roleId').populate('organizationId');
  }

  create(data) {
    const user = new User(data);
    return user.save();
  }

  updateOtp(mobileNumber, code, expiresAt) {
    return User.findOneAndUpdate({ mobileNumber }, { otp: { code, expiresAt } }, { new: true });
  }

  clearOtp(mobileNumber) {
    return User.findOneAndUpdate(
      { mobileNumber },
      { otp: { code: null, expiresAt: null } },
      { new: true }
    );
  }

  updatePassword(mobileNumber, hashedPassword) {
    return User.findOneAndUpdate({ mobileNumber }, { password: hashedPassword }, { new: true });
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
    return User.findByIdAndUpdate(userId, { $set: update }, { new: true }).populate('roleId').populate('organizationId');
  }
}

module.exports = new UserRepository();
