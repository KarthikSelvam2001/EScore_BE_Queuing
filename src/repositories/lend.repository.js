const Lend = require('../models/lend.model');
const { parsePagination, buildPaginationMeta } = require('../utils/paginate');

class LendRepository {
  findOne(filter = {}) {
    return Lend.findOne({ isDeleted: false, ...filter });
  }

  async _generateLendId() {
    const last = await Lend.findOne({ lendId: { $exists: true, $ne: null } })
      .sort({ lendId: -1 })
      .select('lendId');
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
    let baseFilter = { isDeleted: false, ...filter };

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
      .populate('shopId', 'shopName shopCode name');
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

  softDeleteById(id) {
    return Lend.findByIdAndUpdate(id, { isDeleted: true }, { new: true });
  }

  updateStatus(id, status) {
    return Lend.findByIdAndUpdate(id, { status }, { new: true });
  }

  updateById(id, data) {
    return Lend.findByIdAndUpdate(id, data, { new: true });
  }
}

module.exports = new LendRepository();
