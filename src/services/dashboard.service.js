const mongoose = require('mongoose');
const User = require('../models/user.model');
const Lend = require('../models/lend.model');
const Customer = require('../models/customer.model');
const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const { ROLES } = require('../utils/constants');

// ── Helpers ───────────────────────────────────────────────────────────────────

const _toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const _countByRole = (roleCode, createdBy = null) => {
  const filter = { isDeleted: false, isActive: true };
  if (createdBy) filter.createdBy = _toObjectId(createdBy);
  return User.aggregate([
    { $match: filter },
    { $lookup: { from: 'roles', localField: 'roleId', foreignField: '_id', as: 'role' } },
    { $unwind: '$role' },
    { $match: { 'role.roleCode': roleCode } },
    { $count: 'count' },
  ]).then((r) => r[0]?.count ?? 0);
};

const _lendStats = async (lendFilter) => {
  const baseFilter = { isDeleted: false, ...lendFilter };
  const [total, pending, closed, overdue, amountAgg] = await Promise.all([
    Lend.countDocuments(baseFilter),
    Lend.countDocuments({ ...baseFilter, status: 'pending' }),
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
                input: {
                  $filter: { input: { $ifNull: ['$payments', []] }, as: 'p', cond: { $eq: ['$$p.isDeleted', false] } },
                },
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
  return { total, pending, closed, overdue, totalAmount, totalPaid, pendingAmount: Math.max(0, totalAmount - totalPaid) };
};

const _dueToday = (lendFilter) => {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end   = new Date(); end.setHours(23, 59, 59, 999);
  return Lend.find({
    isDeleted: false,
    status: { $in: ['pending', 'overdue'] },
    endDate: { $gte: start, $lte: end },
    ...lendFilter,
  })
    .populate('customerId', 'name mobileNumbers')
    .select('lendId customerId status lendAmount endDate')
    .sort({ status: -1, endDate: 1 })  // overdue first, then pending
    .limit(50);
};

// ── Scoped customer count via lend customerId ─────────────────────────────────

const _customerCountFromLends = async (lendFilter) => {
  const ids = await Lend.find({ isDeleted: false, ...lendFilter }).distinct('customerId');
  return ids.length;
};

// ── Collect shopIds for ADMIN/STAFF ──────────────────────────────────────────

const _collectShopIds = async (userId, roleCode) => {
  const { ADMIN, STAFF, SHOP_OWNER } = ROLES;
  const ownShopIds = await userShopRepository.findShopIdsByUserId(userId);

  if (roleCode === ADMIN) {
    const staffIds = await userRepository.findUserIdsByCreatorAndRole(userId, STAFF);
    const staffShops = await Promise.all(staffIds.map((id) => userShopRepository.findShopIdsByUserId(id)));
    return [...new Set([...ownShopIds, ...staffShops.flat()].map(String))];
  }

  if (roleCode === STAFF) {
    const ownerIds = await userRepository.findUserIdsByCreatorAndRole(userId, SHOP_OWNER);
    const ownerShops = await Promise.all(ownerIds.map((id) => userShopRepository.findShopIdsByUserId(id)));
    return [...new Set([...ownShopIds, ...ownerShops.flat()].map(String))];
  }

  return ownShopIds.map(String);
};

// ── Main dashboard function ───────────────────────────────────────────────────

const getDashboard = async (user) => {
  const roleCode = user.roleId?.roleCode;
  const userId   = user._id;

  // ── SUPER_ADMIN ─────────────────────────────────────────────────────────────
  if (roleCode === ROLES.SUPER_ADMIN) {
    const [admins, staff, shopOwners, customers, lends, dueToday] = await Promise.all([
      _countByRole(ROLES.ADMIN),
      _countByRole(ROLES.STAFF),
      _countByRole(ROLES.SHOP_OWNER),
      Customer.countDocuments(),
      _lendStats({}),
      _dueToday({}),
    ]);
    return { totalAdmins: admins, totalStaff: staff, totalShopOwners: shopOwners, totalCustomers: customers, lends, dueToday };
  }

  // ── ADMIN ────────────────────────────────────────────────────────────────────
  if (roleCode === ROLES.ADMIN) {
    const shopIds = await _collectShopIds(userId, ROLES.ADMIN);
    // Guard: no shops → return zeros for lend stats
    const lendFilter = shopIds.length ? { shopId: { $in: shopIds.map(_toObjectId) } } : { shopId: null };
    const [staff, shopOwners, customers, lends, dueToday] = await Promise.all([
      _countByRole(ROLES.STAFF, userId),
      _countByRole(ROLES.SHOP_OWNER, userId),
      _customerCountFromLends(lendFilter),
      _lendStats(lendFilter),
      _dueToday(lendFilter),
    ]);
    return { totalStaff: staff, totalShopOwners: shopOwners, totalCustomers: customers, lends, dueToday };
  }

  // ── STAFF ────────────────────────────────────────────────────────────────────
  if (roleCode === ROLES.STAFF) {
    const shopIds = await _collectShopIds(userId, ROLES.STAFF);
    const lendFilter = shopIds.length ? { shopId: { $in: shopIds.map(_toObjectId) } } : { shopId: null };
    const [shopOwners, customers, lends, dueToday] = await Promise.all([
      _countByRole(ROLES.SHOP_OWNER, userId),
      _customerCountFromLends(lendFilter),
      _lendStats(lendFilter),
      _dueToday(lendFilter),
    ]);
    return { totalShopOwners: shopOwners, totalCustomers: customers, lends, dueToday };
  }

  // ── SHOP_OWNER ───────────────────────────────────────────────────────────────
  if (roleCode === ROLES.SHOP_OWNER) {
    const lendFilter = { createdBy: _toObjectId(userId) };
    const [customers, lends, dueToday] = await Promise.all([
      _customerCountFromLends(lendFilter),
      _lendStats(lendFilter),
      _dueToday(lendFilter),
    ]);
    return { totalCustomers: customers, lends, dueToday };
  }

  // ── USER ─────────────────────────────────────────────────────────────────────
  if (roleCode === ROLES.USER) {
    const primaryMobile = user.mobileNumbers?.find((m) => m.isPrimary)?.number
      ?? user.mobileNumbers?.[0]?.number;
    const customer = primaryMobile
      ? await Customer.findOne({ mobileNumbers: { $elemMatch: { number: primaryMobile, isPrimary: true } } }).select('_id')
      : null;

    const emptyLends = { total: 0, pending: 0, closed: 0, overdue: 0, totalAmount: 0, totalPaid: 0, pendingAmount: 0 };
    if (!customer) return { lends: emptyLends, dueToday: [] };

    const lendFilter = { customerId: customer._id };
    const [lends, dueToday] = await Promise.all([
      _lendStats(lendFilter),
      _dueToday(lendFilter),
    ]);
    return { lends, dueToday };
  }

  return {};
};

module.exports = { getDashboard };
