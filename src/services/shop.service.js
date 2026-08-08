const shopRepository = require('../repositories/shop.repository');
const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const roleRepository = require('../repositories/role.repository');
const { MESSAGES, ROLES } = require('../utils/constants');

class ShopService {
  async getAll() {
    return shopRepository.findAll();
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

  async create(data) {
    const { roleId, ...shopData } = data;

    // Validate role exists and is SHOP_OWNER
    const role = await roleRepository.findById(roleId);
    if (!role) throw Object.assign(new Error(MESSAGES.ROLE_NOT_FOUND), { statusCode: 404 });
    if (role.roleCode !== ROLES.SHOP_OWNER)
      throw Object.assign(new Error('Only SHOP_OWNER role can be assigned on shop creation'), { statusCode: 400 });

    // Check primary mobile not already registered
    const primaryMobile = shopData.mobileNumbers?.find((m) => m.isPrimary)?.number;
    if (primaryMobile) {
      const existing = await userRepository.findByPrimaryMobile(primaryMobile);
      if (existing) throw Object.assign(new Error(MESSAGES.DUPLICATE_MOBILE), { statusCode: 409 });
    }

    const shop = await shopRepository.create(shopData);

    const user = await userRepository.create({
      name: shopData.personName,
      mobileNumbers: shopData.mobileNumbers,
      password: 'Password@123',
      roleId: role._id,
    });

    await userShopRepository.create({ userId: user._id, shopId: shop._id });

    const populatedUser = await userRepository.findById(user._id);
    return { shop, user: populatedUser.toSafeObject() };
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
