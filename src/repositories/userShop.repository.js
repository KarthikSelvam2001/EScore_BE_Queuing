const UserShop = require('../models/userShop.model');

class UserShopRepository {
  findByUserId(userId) {
    return UserShop.find({ userId, isActive: true }).populate('shopId');
  }

  findByShopId(shopId) {
    return UserShop.find({ shopId }).populate({ path: 'userId', populate: { path: 'roleId' } });
  }

  findByUserAndShop(userId, shopId) {
    return UserShop.findOne({ userId, shopId });
  }

  findById(id) {
    return UserShop.findById(id).populate('shopId').populate('userId');
  }

  create(data) {
    return new UserShop(data).save();
  }

  deleteById(id) {
    return UserShop.findByIdAndDelete(id);
  }

  deleteByUserAndShop(userId, shopId) {
    return UserShop.findOneAndDelete({ userId, shopId });
  }

  findShopIdsByUserId(userId) {
    return UserShop.find({ userId, isActive: true }).distinct('shopId');
  }

  // Bulk: get all shopIds for multiple userIds in one query
  findShopIdsByUserIds(userIds) {
    if (!userIds.length) return Promise.resolve([]);
    return UserShop.find({ userId: { $in: userIds }, isActive: true }).distinct('shopId');
  }

  // Bulk: get all userIds mapped to multiple shopIds in one query
  findUserIdsByShopIds(shopIds) {
    if (!shopIds.length) return Promise.resolve([]);
    return UserShop.find({ shopId: { $in: shopIds }, isActive: true }).distinct('userId');
  }
}

module.exports = new UserShopRepository();
