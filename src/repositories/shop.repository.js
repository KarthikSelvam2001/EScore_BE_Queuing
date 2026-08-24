const Shop = require('../models/shop.model');
const { parsePagination, buildPaginationMeta } = require('../utils/paginate');

const _shopPopulate = (q) => q
  .populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
  .populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } });

class ShopRepository {
  async findAll(query = {}) {
    const { page, limit, skip } = parsePagination(query);
    let filter = {};

    if (query.status) filter.status = query.status;

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter = { $and: [filter, { $or: [
        { name: regex },
        { personName: regex },
        { 'mobileNumbers.number': regex },
      ]}] };
    }

    const [docs, total] = await Promise.all([
      _shopPopulate(Shop.find(filter)).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Shop.countDocuments(filter),
    ]);
    return { docs, pagination: buildPaginationMeta(total, page, limit, docs.length) };
  }

  async findByIds(ids, query = {}) {
    const { page, limit, skip } = parsePagination(query);
    let filter = { _id: { $in: ids } };

    if (query.status) filter.status = query.status;

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter = { $and: [filter, { $or: [
        { name: regex },
        { personName: regex },
        { 'mobileNumbers.number': regex },
      ]}] };
    }

    const [docs, total] = await Promise.all([
      _shopPopulate(Shop.find(filter)).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Shop.countDocuments(filter),
    ]);
    return { docs, pagination: buildPaginationMeta(total, page, limit, docs.length) };
  }

  findById(id) {
    return _shopPopulate(Shop.findById(id));
  }

  create(data) {
    return new Shop(data).save();
  }

  updateById(id, data) {
    return Shop.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });
  }

  softDeleteById(id, updatedBy) {
    return Shop.findByIdAndUpdate(id, { isDeleted: true, deletedAt: new Date(), updatedBy, deletedBy: updatedBy }, { new: true });
  }

  updateStatus(id, status) {
    return Shop.findByIdAndUpdate(id, { status }, { new: true });
  }
}

module.exports = new ShopRepository();
