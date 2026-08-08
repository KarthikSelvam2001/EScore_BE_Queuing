const userShopRepository = require('../repositories/userShop.repository');
const userRepository = require('../repositories/user.repository');
const shopRepository = require('../repositories/shop.repository');
const { MESSAGES, ROLES } = require('../utils/constants');

class UserShopService {
  async assign(userId, shopIds) {
    const user = await userRepository.findById(userId);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    const roleCode = user.roleId?.roleCode;
    if (![ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF, ROLES.SHOP_OWNER].includes(roleCode)) {
      throw Object.assign(
        new Error('Shop mapping is only allowed for SUPER_ADMIN, ADMIN, STAFF, and SHOP_OWNER roles'),
        { statusCode: 400 }
      );
    }

    const results = [];
    const skipped = [];

    for (const shopId of shopIds) {
      const shop = await shopRepository.findById(shopId);
      if (!shop) throw Object.assign(new Error(`Shop not found: ${shopId}`), { statusCode: 404 });

      const existing = await userShopRepository.findByUserAndShop(userId, shopId);
      if (existing) { skipped.push(shopId); continue; }

      const mapping = await userShopRepository.create({ userId, shopId });
      results.push(await userShopRepository.findById(mapping._id));
    }

    return { mappings: results, skipped };
  }

  async getByUserId(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    return userShopRepository.findByUserId(userId);
  }

  async getByShopId(shopId) {
    const shop = await shopRepository.findById(shopId);
    if (!shop) throw Object.assign(new Error(MESSAGES.ORG_NOT_FOUND), { statusCode: 404 });
    return userShopRepository.findByShopId(shopId);
  }

  async remove(id) {
    const mapping = await userShopRepository.findById(id);
    if (!mapping) throw Object.assign(new Error('Shop mapping not found'), { statusCode: 404 });
    await userShopRepository.deleteById(id);
  }
}

module.exports = new UserShopService();
