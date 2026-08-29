const Lend = require('../models/lend.model');
const { parsePagination, buildPaginationMeta } = require('../utils/paginate');

class LendRepository {
  findOne(filter = {}) {
    return Lend.findOne({ isDeleted: false, ...filter });
  }

  async _generateLendId() {
    const last = await Lend.findOne({ lendId: { $exists: true, $ne: null } })
      .sort({ createdAt: -1 })
      .select('lendId')
      .lean();
    if (!last?.lendId) return 'LND000001';
    const num = parseInt(last.lendId.replace('LND', ''), 10);
    return `LND${String(num + 1).padStart(6, '0')}`;
  }

  async create(data) {
    const lendId = await this._generateLendId();
    return Lend.create({ ...data, lendId });
  }

  async findAll(filter = {}, query = {}) {
    const { page, limit, skip } = parsePagination(query);

    // isDeleted filter — default excludes deleted
    let isDeletedFilter;
    if (query.isDeleted === 'true')     isDeletedFilter = { isDeleted: true };
    else if (query.isDeleted === 'all') isDeletedFilter = {};
    else                                isDeletedFilter = { isDeleted: false };

    let baseFilter = { ...isDeletedFilter, ...filter };

    if (query.status) baseFilter.status = query.status;
    if (query.hasGst !== undefined) baseFilter.hasGst = query.hasGst === 'true';

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      baseFilter = { $and: [baseFilter, { $or: [
        { remarks: regex },
        { gstInvoiceNumber: regex },
        ...(!query.status ? [{ status: regex }] : []),
      ]}] };
    }

    const [docs, total] = await Promise.all([
      Lend.find(baseFilter)
        .populate('customerId', 'name aadhaarNumber mobileNumbers addresses')
        .populate('createdBy', 'name mobileNumbers')
        .populate('shopId', 'shopName shopCode name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Lend.countDocuments(baseFilter),
    ]);

    return { docs, pagination: buildPaginationMeta(total, page, limit, docs.length) };
  }

  findById(id) {
    return Lend.findOne({ _id: id, isDeleted: false })
      .populate('customerId', 'name aadhaarNumber mobileNumbers addresses')
      .populate('createdBy', 'name mobileNumbers')
      .populate('shopId', 'name')
      .populate('payments.paidBy', 'name mobileNumbers')
      .populate('payments.deletedBy', 'name mobileNumbers');
  }

  findByCustomerIdWithFilter(customerId, filter = {}) {
    return Lend.find({ customerId, isDeleted: false, ...filter });
  }

  findSummaryByCustomerId(customerId) {
    return Lend.find({ customerId, isDeleted: false }).select('lendAmount status');
  }

  findByCustomerId(customerId) {
    return Lend.find({ customerId, isDeleted: false })
      .select('lendAmount endDate status remarks hasGst gstInvoiceNumber gstBillFile createdAt')
      .sort({ createdAt: -1 });
  }

  findDistinctCustomerIdsByCreator(createdBy) {
    return Lend.find({ createdBy, isDeleted: false }).distinct('customerId');
  }

  findDistinctCustomerIdsByShops(shopIds) {
    return Lend.find({ shopId: { $in: shopIds }, isDeleted: false }).distinct('customerId');
  }

  findDistinctShopIdsByCustomer(customerId) {
    return Lend.find({ customerId, isDeleted: false }).distinct('shopId');
  }

  // ── Payments ────────────────────────────────────────────────────────────────

  addPayment(lendId, payment) {
    return Lend.findByIdAndUpdate(
      lendId,
      { $push: { payments: payment } },
      { new: true }
    );
  }

  updatePayment(lendId, paymentId, update) {
    return Lend.findOneAndUpdate(
      { _id: lendId, 'payments._id': paymentId },
      { $set: {
        'payments.$.amount':  update.amount,
        'payments.$.remarks': update.remarks ?? null,
        'payments.$.paidAt':  update.paidAt,
        'payments.$.paidBy':  update.paidBy,
      }},
      { new: true, runValidators: true }
    );
  }

  softDeletePayment(lendId, paymentId, deletedBy) {
    return Lend.findOneAndUpdate(
      { _id: lendId, 'payments._id': paymentId },
      { $set: {
        'payments.$.isDeleted': true,
        'payments.$.deletedBy': deletedBy,
        'payments.$.deletedAt': new Date(),
      }},
      { new: true }
    );
  }

  // Lean status sync — only fetches lendAmount + payments for auto-close logic
  async syncStatus(lendId) {
    const lend = await Lend.findById(lendId).select('lendAmount status payments').lean();
    if (!lend) return;
    const totalPaid = lend.payments.filter((p) => !p.isDeleted).reduce((s, p) => s + p.amount, 0);
    if (totalPaid >= lend.lendAmount) {
      if (lend.status !== 'closed')
        await Lend.findByIdAndUpdate(lendId, { status: 'closed' });
    } else if (totalPaid > 0) {
      if (lend.status !== 'partially_paid' && lend.status !== 'overdue')
        await Lend.findByIdAndUpdate(lendId, { status: 'partially_paid' });
    } else {
      if (lend.status === 'closed' || lend.status === 'partially_paid')
        await Lend.findByIdAndUpdate(lendId, { status: 'pending' });
    }
  }

  softDeleteById(id, deletedBy) {
    return Lend.findByIdAndUpdate(id, { isDeleted: true, deletedBy, deletedAt: new Date() }, { new: true });
  }

  updateStatus(id, status) {
    return Lend.findByIdAndUpdate(id, { status }, { new: true });
  }

  updateById(id, data) {
    return Lend.findByIdAndUpdate(id, data, { new: true });
  }
}

module.exports = new LendRepository();
