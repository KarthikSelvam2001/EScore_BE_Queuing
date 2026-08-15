const Shop = require('../models/shop.model');

class ShopRepository {
  findAll() {
    return Shop.find().populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } }).populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } }).sort({ name: 1 });
  }

  findByIds(ids) {
    return Shop.find({ _id: { $in: ids } }).populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } }).populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } }).sort({ name: 1 });
  }

  findById(id) {
    return Shop.findById(id).populate({ path: 'createdBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } }).populate({ path: 'updatedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } });
  }

  create(data) {
    return new Shop(data).save();
  }

  updateById(id, data) {
    return Shop.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });
  }

  softDeleteById(id, updatedBy) {
    return Shop.findByIdAndUpdate(id, { isDeleted: true, deletedAt: new Date(), updatedBy }, { new: true });
  }

  updateStatus(id, status) {
    return Shop.findByIdAndUpdate(id, { status }, { new: true });
  }
}

module.exports = new ShopRepository();
