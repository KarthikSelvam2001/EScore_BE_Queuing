const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const roleRepository = require('../repositories/role.repository');
const { MESSAGES, ROLES } = require('../utils/constants');

class UserService {
  async create(data, requestingUser) {
    const creatorRole = requestingUser.roleId?.roleCode;

    const allowedRoleCreation = {
      [ROLES.SUPER_ADMIN]: [ROLES.ADMIN, ROLES.STAFF, ROLES.SHOP_OWNER, ROLES.USER],
      [ROLES.ADMIN]: [ROLES.STAFF, ROLES.SHOP_OWNER],
      [ROLES.STAFF]: [ROLES.SHOP_OWNER],
    };

    if (data.roleCode && allowedRoleCreation[creatorRole]) {
      if (!allowedRoleCreation[creatorRole].includes(data.roleCode)) {
        throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
      }
    }

    // ADMIN/STAFF — do not auto-assign shopId; use POST /user-shops to map shops separately
    if (creatorRole === ROLES.ADMIN || creatorRole === ROLES.STAFF) {
      delete data.shopId;
    }
    
    // Set default password if not provided
    if (!data.password) data.password = 'Password@123';

    const primaryMobile = data.mobileNumbers?.find((m) => m.isPrimary)?.number;
    if (primaryMobile) {
      const existing = await userRepository.findByPrimaryMobile(primaryMobile);
      if (existing) throw Object.assign(new Error(MESSAGES.DUPLICATE_MOBILE), { statusCode: 409 });
    }

    const user = await userRepository.create(data);
    return user.toSafeObject();
  }

  async getAll(requestingUser, query = {}) {
    const roleCode = requestingUser.roleId?.roleCode;
    const filter = {};

    if (query.isActive === 'false') filter.isActive = false;
    else if (query.isActive === 'all') { /* no filter */ }
    else filter.isActive = true;

    if (query.roleCode) {
      const role = await roleRepository.findByCode(query.roleCode);
      if (role) filter.roleId = role._id;
      else return [];
    }

    // ADMIN/STAFF — scope to users mapped to any of their shops
    if (roleCode === ROLES.ADMIN || roleCode === ROLES.STAFF) {
      const shopIds = await userShopRepository.findShopIdsByUserId(requestingUser._id);
      const allMappings = await Promise.all(shopIds.map((sid) => userShopRepository.findByShopId(sid)));
      const userIds = [...new Set(allMappings.flat().map((m) => m.userId?._id?.toString() ?? m.userId?.toString()))];
      filter._id = { $in: userIds };
    }

    const users = await userRepository.findAll(filter);
    return users.map((u) => u.toSafeObject());
  }

  async getById(id, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    await this._assertScope(user, requestingUser);
    return user.toSafeObject();
  }

  async update(id, data, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    await this._assertScope(user, requestingUser);

    // Prevent privilege escalation — cannot assign a role higher than creator's level
    if (data.roleId) {
      delete data.roleId; // role changes must go through dedicated role assignment
    }

    if (data.mobileNumbers) {
      const primaryMobile = data.mobileNumbers.find((m) => m.isPrimary)?.number;
      if (primaryMobile) {
        const existing = await userRepository.findByPrimaryMobile(primaryMobile);
        if (existing && existing._id.toString() !== id) {
          throw Object.assign(new Error(MESSAGES.DUPLICATE_MOBILE), { statusCode: 409 });
        }
      }
    }

    const updated = await userRepository.updateById(id, data);
    return updated.toSafeObject();
  }

  async remove(id, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    await this._assertScope(user, requestingUser);
    await userRepository.softDeleteById(id);
  }

  async updateStatus(id, isActive, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    await this._assertScope(user, requestingUser);
    const updated = await userRepository.updateStatus(id, isActive);
    return updated.toSafeObject();
  }

  async updateSettings(userId, settings) {
    const update = {};
    for (const [key, value] of Object.entries(settings)) {
      update[`settings.${key}`] = value;
    }
    if (Object.keys(update).length === 0) {
      throw Object.assign(new Error('No settings provided'), { statusCode: 400 });
    }
    if (settings.isDefault === undefined) {
      update['settings.isDefault'] = false;
    }
    const user = await userRepository.updateSettings(userId, update);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    return user.toSafeObject();
  }

  // Scope check — ADMIN/STAFF can only access users mapped to their shops
  async _assertScope(targetUser, requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    if (roleCode === ROLES.SUPER_ADMIN) return;

    if (roleCode === ROLES.ADMIN || roleCode === ROLES.STAFF) {
      const requesterShopIds = await userShopRepository.findShopIdsByUserId(requestingUser._id);
      const targetShopIds = await userShopRepository.findShopIdsByUserId(targetUser._id);
      const requesterSet = new Set(requesterShopIds.map((id) => id.toString()));
      const hasOverlap = targetShopIds.some((id) => requesterSet.has(id.toString()));
      if (!hasOverlap) throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
    }
  }
}

module.exports = new UserService();
