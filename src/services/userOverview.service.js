const mongoose = require('mongoose');
const User = require('../models/user.model');
const Lend = require('../models/lend.model');
const Customer = require('../models/customer.model');
const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const lendRepository = require('../repositories/lend.repository');
const customerRepository = require('../repositories/customer.repository');
const { ROLES, MESSAGES } = require('../utils/constants');

const { fileUrl } = require('../utils/fileUrl');

const _toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const _lendStats = async (lendFilter) => {
  const baseFilter = { isDeleted: false, ...lendFilter };
  const [total, pending, partiallyPaid, closed, overdue, amountAgg] = await Promise.all([
    Lend.countDocuments(baseFilter),
    Lend.countDocuments({ ...baseFilter, status: 'pending' }),
    Lend.countDocuments({ ...baseFilter, status: 'partially_paid' }),
    Lend.countDocuments({ ...baseFilter, status: 'closed' }),
    Lend.countDocuments({ ...baseFilter, status: 'overdue' }),
    Lend.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$lendAmount' },
          totalPaid: {
            $sum: {
              $reduce: {
                input: { $filter: { input: { $ifNull: ['$payments', []] }, as: 'p', cond: { $eq: ['$$p.isDeleted', false] } } },
                initialValue: 0,
                in: { $add: ['$$value', '$$this.amount'] },
              },
            },
          },
        },
      },
    ]),
  ]);
  const totalAmount = amountAgg[0]?.totalAmount ?? 0;
  const totalPaid   = amountAgg[0]?.totalPaid   ?? 0;
  return { total, pending, partiallyPaid, closed, overdue, totalAmount, totalPaid, pendingAmount: Math.max(0, totalAmount - totalPaid) };
};

const _customerCountFromLends = async (lendFilter) => {
  const ids = await Lend.find({ isDeleted: false, ...lendFilter }).distinct('customerId');
  if (!ids.length) return 0;
  const result = await Customer.aggregate([
    { $match: { _id: { $in: ids }, userId: { $ne: null } } },
    { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
    { $match: { 'user.0': { $exists: true } } },
    { $count: 'count' },
  ]);
  return result[0]?.count ?? 0;
};

const _countByRoleInIds = (roleCode, userIds) =>
  User.aggregate([
    { $match: { _id: { $in: userIds.map(_toObjectId) }, isDeleted: false, isActive: true } },
    { $lookup: { from: 'roles', localField: 'roleId', foreignField: '_id', as: 'role' } },
    { $unwind: '$role' },
    { $match: { 'role.roleCode': roleCode } },
    { $count: 'count' },
  ]).then((r) => r[0]?.count ?? 0);

const _collectShopIds = async (userId, roleCode) => {
  const ownShopIds = (await userShopRepository.findShopIdsByUserId(userId)).map(String);
  if (roleCode === ROLES.ADMIN) {
    const staffIds = await userRepository.findUserIdsByCreatorAndRole(userId, ROLES.STAFF);
    const staffShops = (await Promise.all(staffIds.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
    return [...new Set([...ownShopIds, ...staffShops])];
  }
  if (roleCode === ROLES.STAFF) {
    const ownerIds = await userRepository.findUserIdsByCreatorAndRole(userId, ROLES.SHOP_OWNER);
    const ownerShops = (await Promise.all(ownerIds.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
    return [...new Set([...ownShopIds, ...ownerShops])];
  }
  return ownShopIds;
};

const _visibleUserIdsForAdmin = async (userId) => {
  const ownShopIds = (await userShopRepository.findShopIdsByUserId(userId)).map(String);
  const createdStaffs = await userRepository.findUserIdsByCreatorAndRole(userId, ROLES.STAFF);
  const staffShopIds = (await Promise.all(createdStaffs.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
  const allShopIds = [...new Set([...ownShopIds, ...staffShopIds])];
  const allMappings = (await Promise.all(allShopIds.map((sid) => userShopRepository.findByShopId(sid)))).flat();
  const shopMappedIds = allMappings.map((m) => m.userId?._id?.toString() ?? m.userId?.toString());
  const directlyCreatedIds = (await userRepository.findUserIdsByCreator(userId)).map(String);
  const underStaffCreatedIds = (await Promise.all(createdStaffs.map((id) => userRepository.findUserIdsByCreator(id)))).flat().map(String);
  const lendCustomerIds = allShopIds.length ? await lendRepository.findDistinctCustomerIdsByShops(allShopIds) : [];
  const lendLinkedUserIds = lendCustomerIds.length
    ? (await customerRepository.findAll({ _id: { $in: lendCustomerIds }, userId: { $ne: null } })).map((c) => c.userId.toString())
    : [];
  return [...new Set([...shopMappedIds, ...directlyCreatedIds, ...underStaffCreatedIds, ...lendLinkedUserIds])];
};

const _visibleUserIdsForStaff = async (userId) => {
  const ownShopIds = (await userShopRepository.findShopIdsByUserId(userId)).map(String);
  const createdOwners = await userRepository.findUserIdsByCreatorAndRole(userId, ROLES.SHOP_OWNER);
  const ownerShopIds = (await Promise.all(createdOwners.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
  const allShopIds = [...new Set([...ownShopIds, ...ownerShopIds])];
  const allMappings = (await Promise.all(allShopIds.map((sid) => userShopRepository.findByShopId(sid)))).flat();
  const shopMappedIds = allMappings.map((m) => m.userId?._id?.toString() ?? m.userId?.toString());
  const directlyCreatedIds = (await userRepository.findUserIdsByCreator(userId)).map(String);
  const lendCustomerIds = allShopIds.length ? await lendRepository.findDistinctCustomerIdsByShops(allShopIds) : [];
  const lendLinkedUserIds = lendCustomerIds.length
    ? (await customerRepository.findAll({ _id: { $in: lendCustomerIds }, userId: { $ne: null } })).map((c) => c.userId.toString())
    : [];
  return [...new Set([...shopMappedIds, ...directlyCreatedIds, ...lendLinkedUserIds])];
};

// ── Build profile object from user doc ───────────────────────────────────────

const _buildProfile = (user) => ({
  _id:           user._id,
  name:          user.name,
  profilePhoto:  user.profilePhoto ? fileUrl(user.profilePhoto) : null,
  roleCode:      user.roleId?.roleCode ?? null,
  roleName:      user.roleId?.roleName ?? null,
  isActive:      user.isActive,
  mobileNumbers: user.mobileNumbers ?? [],
  aadhaarNumber: user.aadhaarNumber ?? null,
  addresses:     user.addresses ?? [],
  createdBy:     user.createdBy
    ? { _id: user.createdBy._id, name: user.createdBy.name }
    : null,
  createdAt: user.createdAt,
});

// ── Main overview function ────────────────────────────────────────────────────

const getUserOverview = async (targetId) => {
  const user = await userRepository.findById(targetId);
  if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

  const roleCode = user.roleId?.roleCode;
  const userId   = user._id;
  const profile  = _buildProfile(user);

  // ── ADMIN ──────────────────────────────────────────────────────────────────
  if (roleCode === ROLES.ADMIN) {
    const [visibleIds, shopIds] = await Promise.all([
      _visibleUserIdsForAdmin(userId),
      _collectShopIds(userId, ROLES.ADMIN),
    ]);
    const lendFilter = shopIds.length ? { shopId: { $in: shopIds.map(_toObjectId) } } : { shopId: null };
    const [totalStaff, totalShopOwners, totalCustomers, lends] = await Promise.all([
      visibleIds.length ? _countByRoleInIds(ROLES.STAFF, visibleIds) : 0,
      visibleIds.length ? _countByRoleInIds(ROLES.SHOP_OWNER, visibleIds) : 0,
      _customerCountFromLends(lendFilter),
      _lendStats(lendFilter),
    ]);
    return { profile, stats: { totalStaff, totalShopOwners, totalCustomers, lends } };
  }

  // ── STAFF ──────────────────────────────────────────────────────────────────
  if (roleCode === ROLES.STAFF) {
    const [visibleIds, shopIds] = await Promise.all([
      _visibleUserIdsForStaff(userId),
      _collectShopIds(userId, ROLES.STAFF),
    ]);
    const lendFilter = shopIds.length ? { shopId: { $in: shopIds.map(_toObjectId) } } : { shopId: null };
    const [totalShopOwners, totalCustomers, lends] = await Promise.all([
      visibleIds.length ? _countByRoleInIds(ROLES.SHOP_OWNER, visibleIds) : 0,
      _customerCountFromLends(lendFilter),
      _lendStats(lendFilter),
    ]);
    return { profile, stats: { totalShopOwners, totalCustomers, lends } };
  }

  // ── SHOP_OWNER ─────────────────────────────────────────────────────────────
  if (roleCode === ROLES.SHOP_OWNER) {
    const lendFilter = { createdBy: _toObjectId(userId) };
    const [shopMappings, totalCustomers, lends] = await Promise.all([
      userShopRepository.findByUserId(userId),
      _customerCountFromLends(lendFilter),
      _lendStats(lendFilter),
    ]);
    const shop = shopMappings[0]?.shopId ?? null;
    const shopPhoto = shop?.shopLogo ?? null;
    return { profile: { ...profile, shopPhoto }, stats: { totalCustomers, lends } };
  }

  // ── USER ───────────────────────────────────────────────────────────────────
  if (roleCode === ROLES.USER) {
    const primaryMobile = user.mobileNumbers?.find((m) => m.isPrimary)?.number
      ?? user.mobileNumbers?.[0]?.number;
    const customer = primaryMobile
      ? await Customer.findOne({ mobileNumbers: { $elemMatch: { number: primaryMobile, isPrimary: true } } }).select('_id')
      : null;
    const emptyLends = { total: 0, pending: 0, partiallyPaid: 0, closed: 0, overdue: 0, totalAmount: 0, totalPaid: 0, pendingAmount: 0 };
    if (!customer) return { profile, stats: { lends: emptyLends } };
    const lends = await _lendStats({ customerId: customer._id });
    return { profile, stats: { lends } };
  }

  return { profile, stats: {} };
};

module.exports = { getUserOverview };
