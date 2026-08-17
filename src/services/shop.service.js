const shopRepository = require('../repositories/shop.repository');
const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const roleRepository = require('../repositories/role.repository');
const { MESSAGES, ROLES, AUTH } = require('../utils/constants');

const _collectShopIds = async (userId, roleCode) => {
  const ownShopIds = (await userShopRepository.findShopIdsByUserId(userId)).map(String);
  if (roleCode === ROLES.ADMIN) {
    const createdStaffs = await userRepository.findUserIdsByCreatorAndRole(userId, ROLES.STAFF);
    const staffShopIds = (await Promise.all(createdStaffs.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
    return [...new Set([...ownShopIds, ...staffShopIds])];
  }
  if (roleCode === ROLES.STAFF) {
    const createdOwners = await userRepository.findUserIdsByCreatorAndRole(userId, ROLES.SHOP_OWNER);
    const ownerShopIds = (await Promise.all(createdOwners.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
    return [...new Set([...ownShopIds, ...ownerShopIds])];
  }
  return ownShopIds;
};

class ShopService {
  async getAll(requestingUser, query = {}) {
    const roleCode = requestingUser.roleId?.roleCode;

    if (roleCode === ROLES.SUPER_ADMIN) return shopRepository.findAll(query);

    if (roleCode === ROLES.ADMIN || roleCode === ROLES.STAFF) {
      const shopIds = await _collectShopIds(requestingUser._id, roleCode);
      return shopRepository.findByIds(shopIds, query);
    }

    if (roleCode === ROLES.SHOP_OWNER) {
      const shopIds = await userShopRepository.findShopIdsByUserId(requestingUser._id);
      return shopRepository.findByIds(shopIds, query);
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
      aadhaarNumber: shopData.aadhaarNumber || null,
      mobileNumbers: shopData.mobileNumbers,
      addresses: shopData.addresses || [],
      password: AUTH.DEFAULT_PASSWORD,
      roleId: role._id,
      createdBy: requestingUser._id,
      isFirst: true,
    });

    await userShopRepository.create({ userId: user._id, shopId: shop._id });

    // Also map the creator (ADMIN/SUPER_ADMIN) to the shop so they can see it
    if (requestingUser._id.toString() !== user._id.toString()) {
      await userShopRepository.create({ userId: requestingUser._id, shopId: shop._id });
    }

    const populatedShop = await shopRepository.findById(shop._id);
    const populatedUser = await userRepository.findById(user._id);
    return { shop: populatedShop, user: populatedUser.toSafeObject() };
  }

  async update(id, data, requestingUser) {
    await this.getById(id);
    await shopRepository.updateById(id, { ...data, updatedBy: requestingUser._id });

    // Sync SHOP_OWNER user — name, aadhaarNumber, mobileNumbers, addresses
    const userUpdate = {};
    if (data.personName)    userUpdate.name          = data.personName;
    if (data.aadhaarNumber !== undefined) userUpdate.aadhaarNumber = data.aadhaarNumber;
    if (data.mobileNumbers) userUpdate.mobileNumbers = data.mobileNumbers;
    if (data.addresses)     userUpdate.addresses     = data.addresses;

    if (Object.keys(userUpdate).length) {
      const mappings = await userShopRepository.findByShopId(id);
      const shopOwnerRole = await roleRepository.findByCode(ROLES.SHOP_OWNER);
      const shopOwnerMapping = mappings.find(
        (m) => m.userId?.roleId?.toString() === shopOwnerRole?._id?.toString()
      );
      if (shopOwnerMapping?.userId?._id) {
        await userRepository.updateById(shopOwnerMapping.userId._id, { ...userUpdate, updatedBy: requestingUser._id });
      }
    }

    return shopRepository.findById(id);
  }

  async remove(id, requestingUser) {
    await this.getById(id);
    return shopRepository.softDeleteById(id, requestingUser._id);
  }

  async updateStatus(id, status, requestingUser) {
    await this.getById(id);
    await shopRepository.updateById(id, { status, updatedBy: requestingUser._id });
    return shopRepository.findById(id);
  }
}

module.exports = new ShopService();
