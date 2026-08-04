const userRepository = require('../repositories/user.repository');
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

    // ADMIN/STAFF can only create users under their own shop
    if (creatorRole === ROLES.ADMIN || creatorRole === ROLES.STAFF) {
      data.shopId = requestingUser.shopId?._id ?? requestingUser.shopId ?? null;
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

    // isActive filter: default true, 'false' = inactive only, 'all' = both
    if (query.isActive === 'false') filter.isActive = false;
    else if (query.isActive === 'all') { /* no filter */ }
    else filter.isActive = true;

    if (roleCode === ROLES.ADMIN || roleCode === ROLES.STAFF) {
      filter.shopId = requestingUser.shopId?._id ?? requestingUser.shopId;
    }

    const users = await userRepository.findAll(filter);
    return users.map((u) => u.toSafeObject());
  }

  async getById(id, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    this._assertScope(user, requestingUser);
    return user.toSafeObject();
  }

  async update(id, data, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    this._assertScope(user, requestingUser);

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

    this._assertScope(user, requestingUser);
    await userRepository.softDeleteById(id);
  }

  async updateStatus(id, isActive, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    this._assertScope(user, requestingUser);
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

  // Ensure ADMIN/STAFF can only access users within their own shop
  _assertScope(targetUser, requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    if (roleCode === ROLES.SUPER_ADMIN) return;

    const requesterShopId = (requestingUser.shopId?._id ?? requestingUser.shopId)?.toString();
    const targetShopId = (targetUser.shopId?._id ?? targetUser.shopId)?.toString();

    if (requesterShopId && requesterShopId !== targetShopId) {
      throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
    }
  }
}

module.exports = new UserService();
