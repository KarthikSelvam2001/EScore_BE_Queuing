const userShopRepository = require('../repositories/userShop.repository');
const userRepository = require('../repositories/user.repository');
const shopRepository = require('../repositories/shop.repository');
const { MESSAGES, ROLES } = require('../utils/constants');

class UserShopService {
  async assign(userId, shopIds) {
    const user = await userRepository.findByIdForAuth(userId);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    const roleCode = user.roleId?.roleCode;
    if (![ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF, ROLES.SHOP_OWNER].includes(roleCode)) {
      throw Object.assign(new Error(MESSAGES.USER_SHOP_ROLE_INVALID), { statusCode: 400 });
    }

    // Validate all shops and existing mappings in parallel
    const [shops, existingMappings] = await Promise.all([
      Promise.all(shopIds.map((id) => shopRepository.findById(id))),
      Promise.all(shopIds.map((id) => userShopRepository.findByUserAndShop(userId, id))),
    ]);

    const results = [];
    const skipped = [];
    const toCreate = [];

    for (let i = 0; i < shopIds.length; i++) {
      if (!shops[i]) throw Object.assign(new Error(MESSAGES.ORG_NOT_FOUND), { statusCode: 404 });
      if (existingMappings[i]) { skipped.push(shopIds[i]); continue; }
      toCreate.push(shopIds[i]);
    }

    // Create all new mappings in parallel
    const created = await Promise.all(toCreate.map((shopId) => userShopRepository.create({ userId, shopId })));
    const populated = await Promise.all(created.map((m) => userShopRepository.findById(m._id)));
    results.push(...populated);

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
    if (!mapping) throw Object.assign(new Error(MESSAGES.USER_SHOP_NOT_FOUND), { statusCode: 404 });
    await userShopRepository.deleteById(id);
  }
}

module.exports = new UserShopService();
