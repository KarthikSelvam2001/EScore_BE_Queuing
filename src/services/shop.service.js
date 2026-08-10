const shopRepository = require('../repositories/shop.repository');
const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const roleRepository = require('../repositories/role.repository');
const { MESSAGES, ROLES, AUTH } = require('../utils/constants');

class ShopService {
  async getAll(requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;

    if (roleCode === ROLES.SUPER_ADMIN || roleCode === ROLES.ADMIN || roleCode === ROLES.STAFF) {
      // ADMIN/STAFF: only their mapped shops
      if (roleCode === ROLES.ADMIN || roleCode === ROLES.STAFF) {
        const shopIds = await userShopRepository.findShopIdsByUserId(requestingUser._id);
        return shopRepository.findByIds(shopIds);
      }
      // SUPER_ADMIN: all non-deleted shops
      return shopRepository.findAll();
    }

    if (roleCode === ROLES.SHOP_OWNER) {
      const shopIds = await userShopRepository.findShopIdsByUserId(requestingUser._id);
      return shopRepository.findByIds(shopIds);
    }

    throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
  }

  async getById(id) {
    const shop = await shopRepository.findById(id);
    if (!shop) {
      const error = new Error(MESSAGES.ORG_NOT_FOUND);
      error.statusCode = 404;
      throw error;
    }
    return shop;
  }

  async create(data, requestingUser) {
    const { ...shopData } = data;

    const role = await roleRepository.findByCode(ROLES.SHOP_OWNER);
    if (!role) throw Object.assign(new Error(MESSAGES.ROLE_NOT_FOUND), { statusCode: 404 });

    const primaryMobile = shopData.mobileNumbers?.find((m) => m.isPrimary)?.number;
    if (primaryMobile) {
      const existing = await userRepository.findByPrimaryMobile(primaryMobile);
      if (existing) throw Object.assign(new Error(MESSAGES.DUPLICATE_MOBILE), { statusCode: 409 });
    }

    const shop = await shopRepository.create({ ...shopData, createdBy: requestingUser._id });

    const user = await userRepository.create({
      name: shopData.personName,
      mobileNumbers: shopData.mobileNumbers,
      password: AUTH.DEFAULT_PASSWORD,
      roleId: role._id,
      createdBy: requestingUser._id,
    });

    await userShopRepository.create({ userId: user._id, shopId: shop._id });

    const populatedShop = await shopRepository.findById(shop._id);
    const populatedUser = await userRepository.findById(user._id);
    return { shop: populatedShop, user: populatedUser.toSafeObject() };
  }

  async update(id, data) {
    await this.getById(id);
    return shopRepository.updateById(id, data);
  }

  async remove(id) {
    await this.getById(id);
    return shopRepository.softDeleteById(id);
  }

  async updateStatus(id, status) {
    await this.getById(id);
    return shopRepository.updateStatus(id, status);
  }
}

module.exports = new ShopService();
