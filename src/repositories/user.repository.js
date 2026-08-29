const User = require('../models/user.model');
const { parsePagination, buildPaginationMeta } = require('../utils/paginate');

class UserRepository {
  findByIdLean(id) {
    return User.findOne({ _id: id, isDeleted: false })
      .select('name mobileNumbers roleId createdBy')
      .populate({ path: 'roleId', select: 'roleName roleCode' });
  }

  findById(id) {
    return User.findOne({ _id: id, isDeleted: false })
      .populate({ path: 'roleId', populate: { path: 'permissions' } })
      .populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
      .populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } });
  }

  // Lightweight version for JWT middleware — skips createdBy/updatedBy
  findByIdForAuth(id) {
    return User.findOne({ _id: id, isDeleted: false })
      .select('-password -refreshTokens -otp')
      .populate({ path: 'roleId', populate: { path: 'permissions', select: 'permissionCode' } });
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

    // ── Search ───────────────────────────────────────────────────────────────────
    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter = { $and: [filter, { $or: [
        { name: regex },
        { 'mobileNumbers.number': regex },
        { aadhaarNumber: regex },
      ]}] };
    }

    // ── Date range ───────────────────────────────────────────────────────────────
    if (query.from || query.to) {
      const dateFilter = {};
      if (query.from) dateFilter.$gte = new Date(query.from);
      if (query.to) {
        const to = new Date(query.to);
        to.setHours(23, 59, 59, 999);
        dateFilter.$lte = to;
      }
      filter = { $and: [filter, { createdAt: dateFilter }] };
    }

    // ── Location ──────────────────────────────────────────────────────────────────
    if (query.state) {
      filter = { $and: [filter, { 'addresses.state': new RegExp(query.state, 'i') }] };
    }
    if (query.city) {
      filter = { $and: [filter, { 'addresses.city': new RegExp(query.city, 'i') }] };
    }

    // ── Sort ──────────────────────────────────────────────────────────────────────
    const sortOrder = query.sortBy === 'oldest' ? 1 : -1;

    const [docs, total] = await Promise.all([
      User.find(filter)
        .populate('roleId')
        .populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
        .populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
        .sort({ createdAt: sortOrder })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    return { docs, pagination: buildPaginationMeta(total, page, limit, docs.length) };
  }

  async findCreators(userIds, query = {}) {
    const { page, limit, skip } = parsePagination(query);
    let filter = { _id: { $in: userIds }, isDeleted: false };
    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter = { $and: [filter, { $or: [
        { name: regex },
        { 'mobileNumbers.number': regex },
      ]}] };
    }
    const [docs, total] = await Promise.all([
      User.find(filter)
        .populate('roleId', 'roleName roleCode')
        .select('name mobileNumbers roleId')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);
    return { docs, pagination: buildPaginationMeta(total, page, limit, docs.length) };
  }

  findUserIdsByCreator(creatorId) {
    return User.find({ createdBy: creatorId, isActive: true, isDeleted: false }).distinct('_id');
  }

  // Bulk: get all userIds created by multiple creators in one query
  findUserIdsByCreators(creatorIds) {
    if (!creatorIds.length) return Promise.resolve([]);
    return User.find({ createdBy: { $in: creatorIds }, isActive: true, isDeleted: false }).distinct('_id');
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
    return User.findByIdAndUpdate(id, { isDeleted: true, isActive: false, updatedBy, deletedBy: updatedBy, deletedAt: new Date() }, { new: true });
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
