const Shop = require('../models/shop.model');

class ShopRepository {
  findAll() {
    return Shop.find({ deletedAt: null }).populate('createdBy', 'name mobileNumbers').sort({ name: 1 });
  }

  findByIds(ids) {
    return Shop.find({ _id: { $in: ids }, deletedAt: null }).populate('createdBy', 'name mobileNumbers').sort({ name: 1 });
  }

  findById(id) {
    return Shop.findById(id).populate('createdBy', 'name mobileNumbers');
  }

  create(data) {
    return new Shop(data).save();
  }

  updateById(id, data) {
    return Shop.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  }

  softDeleteById(id) {
    return Shop.findByIdAndUpdate(id, { deletedAt: new Date() }, { new: true });
  }

  updateStatus(id, status) {
    return Shop.findByIdAndUpdate(id, { status }, { new: true });
  }
}

module.exports = new ShopRepository();
