const User = require('../models/user.model');
const { parsePagination, buildPaginationMeta } = require('../utils/paginate');

class UserRepository {
  findById(id) {
    return User.findOne({ _id: id, isDeleted: false })
      .populate({ path: 'roleId', populate: { path: 'permissions' } })
      .populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
      .populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } });
  }

  findByPrimaryMobile(number) {
    return User.findOne({ mobileNumbers: { $elemMatch: { number, isPrimary: true } }, isDeleted: false });
  }

  findByPrimaryMobileWithRole(number) {
    return User.findOne({ mobileNumbers: { $elemMatch: { number, isPrimary: true } }, isDeleted: false })
      .populate('roleId', 'roleCode');
  }

  findByAnyMobile(number) {
    return User.findOne({ 'mobileNumbers.number': number, isDeleted: false });
  }

  findByMobileForAuth(number) {
    return User.findOne({ mobileNumbers: { $elemMatch: { number, isPrimary: true } }, isDeleted: false })
      .populate({ path: 'roleId', populate: { path: 'permissions' } })
      .populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
      .populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } });
  }

  async findAncestorChain(userId) {
    const chain = [];
    const seen = new Set();
    // Start from the logged-in user to get their createdBy
    let current = await User.findOne({ _id: userId, isDeleted: false })
      .select('createdBy');
    let currentId = current?.createdBy ?? null;
    while (currentId) {
      if (seen.has(String(currentId))) break;
      seen.add(String(currentId));
      const ancestor = await User.findOne({ _id: currentId, isDeleted: false })
        .select('name mobileNumbers roleId createdBy')
        .populate({ path: 'roleId', select: 'roleName roleCode' });
      if (!ancestor) break;
      chain.push(ancestor);
      currentId = ancestor.createdBy ?? null;
      if (chain.length >= 10) break;
    }
    return chain;
  }

  findByRefreshToken(token) {
    return User.findOne({ refreshTokens: token, isDeleted: false })
      .populate({ path: 'roleId', populate: { path: 'permissions' } })
      .populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
      .populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } });
  }

  async findAll(filter = {}, query = {}) {
    const { page, limit, skip } = parsePagination(query);

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      const searchOr = [
        { name: regex },
        { 'mobileNumbers.number': regex },
        { aadhaarNumber: regex },
      ];
      // Combine with existing filter using $and to avoid overwriting _id/$ne filters
      filter = { $and: [filter, { $or: searchOr }] };
    }

    const [docs, total] = await Promise.all([
      User.find(filter)
        .populate('roleId')
        .populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
        .populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    return { docs, pagination: buildPaginationMeta(total, page, limit, docs.length) };
  }

  findUserIdsByCreator(creatorId) {
    return User.find({ createdBy: creatorId, isActive: true, isDeleted: false }).distinct('_id');
  }

  findByMobileNumbers(numbers) {
    return User.find({ 'mobileNumbers.number': { $in: numbers }, isDeleted: false }).distinct('_id');
  }

  findUserIdsByCreatorAndRole(creatorId, roleCode) {
    return User.find({ createdBy: creatorId, isActive: true, isDeleted: false })
      .populate({ path: 'roleId', match: { roleCode } })
      .then((users) => users.filter((u) => u.roleId).map((u) => u._id));
  }

  create(data) {
    return new User(data).save();
  }

  updateById(id, data) {
    return User.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true })
      .populate('roleId');
  }

  updateStatus(id, isActive) {
    return User.findByIdAndUpdate(id, { isActive }, { new: true })
      .populate({ path: 'roleId', populate: { path: 'permissions' } });
  }

  softDeleteById(id, updatedBy) {
    return User.findByIdAndUpdate(id, { isDeleted: true, isActive: false, updatedBy }, { new: true });
  }

  updateOtp(primaryMobile, code, expiresAt) {
    return User.findOneAndUpdate(
      { mobileNumbers: { $elemMatch: { number: primaryMobile, isPrimary: true } }, isDeleted: false },
      { otp: { code, expiresAt } },
      { new: true }
    );
  }

  clearOtp(primaryMobile) {
    return User.findOneAndUpdate(
      { mobileNumbers: { $elemMatch: { number: primaryMobile, isPrimary: true } }, isDeleted: false },
      { otp: { code: null, expiresAt: null } },
      { new: true }
    );
  }

  updatePassword(primaryMobile, hashedPassword) {
    return User.findOneAndUpdate(
      { mobileNumbers: { $elemMatch: { number: primaryMobile, isPrimary: true } }, isDeleted: false },
      { password: hashedPassword },
      { new: true }
    );
  }

  setIsFirst(userId, value) {
    return User.findByIdAndUpdate(userId, { isFirst: value }, { new: true });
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
      .populate('roleId');
  }
}

module.exports = new UserRepository();
