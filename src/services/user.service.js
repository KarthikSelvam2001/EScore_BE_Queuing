const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const roleRepository = require('../repositories/role.repository');
const lendRepository = require('../repositories/lend.repository');
const customerRepository = require('../repositories/customer.repository');
const User = require('../models/user.model');
const { buildPaginationMeta, parsePagination } = require('../utils/paginate');
const { MESSAGES, ROLES, AUTH } = require('../utils/constants');

const _mask = (value) => value ? `xxxxxx${String(value).slice(-4)}` : value;

const _maskUserFields = (userObj) => {
  if (userObj.mobileNumbers) {
    userObj.mobileNumbers = userObj.mobileNumbers.map((m) => ({ ...m, number: _mask(m.number) }));
  }
  if (userObj.aadhaarNumber) userObj.aadhaarNumber = _mask(userObj.aadhaarNumber);
  return userObj;
};

const buildEmpty = (query) => {
  const { page, limit } = parsePagination(query);
  return buildPaginationMeta(0, page, limit, 0);
};

class UserService {
  async create(data, requestingUser) {
    const creatorRole = requestingUser.roleId?.roleCode;

    const allowedRoleCreation = {
      [ROLES.SUPER_ADMIN]: [ROLES.ADMIN, ROLES.STAFF, ROLES.SHOP_OWNER, ROLES.USER],
      [ROLES.ADMIN]: [ROLES.STAFF, ROLES.SHOP_OWNER, ROLES.USER],
      [ROLES.STAFF]: [ROLES.SHOP_OWNER, ROLES.USER],
    };

    if (data.roleCode) {
      const allowed = allowedRoleCreation[creatorRole];
      if (!allowed || !allowed.includes(data.roleCode)) {
        throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
      }
    }

    // ADMIN/STAFF — do not auto-assign shopId; use POST /user-shops to map shops separately
    if (creatorRole === ROLES.ADMIN || creatorRole === ROLES.STAFF) {
      delete data.shopId;
    }

    // Set default password if not provided
    if (!data.password) data.password = AUTH.DEFAULT_PASSWORD;

    // Resolve roleCode → roleId
    if (data.roleCode) {
      const role = await roleRepository.findByCode(data.roleCode);
      if (!role) throw Object.assign(new Error(MESSAGES.ROLE_NOT_FOUND), { statusCode: 404 });
      data.roleId = role._id;
      delete data.roleCode;
    }

    data.createdBy = requestingUser._id;

    const primaryMobile = data.mobileNumbers?.find((m) => m.isPrimary)?.number;
    if (primaryMobile) {
      const existing = await userRepository.findByPrimaryMobile(primaryMobile);
      if (existing) throw Object.assign(new Error(MESSAGES.DUPLICATE_MOBILE), { statusCode: 409 });
    }

    const created = await userRepository.create(data);
    const user = await userRepository.findById(created._id);
    return user.toSafeObject();
  }

  async getAll(requestingUser, query = {}) {
    const roleCode = requestingUser.roleId?.roleCode;
    const filter = {};

    if (query.isActive === 'false') filter.isActive = false;
    else if (query.isActive === 'all') { /* no filter */ }
    else filter.isActive = true;

    if (query.isDeleted === 'true') filter.isDeleted = true;
    else if (query.isDeleted === 'all') { /* no filter */ }
    else filter.isDeleted = false;

    if (query.roleCode) {
      const role = await roleRepository.findByCode(query.roleCode);
      if (role) filter.roleId = role._id;
      else return { users: [], pagination: buildEmpty(query) };
    }

    if (query.createdBy) filter.createdBy = query.createdBy;

    // Never expose SUPER_ADMIN users to anyone
    const superAdminRole = await roleRepository.findByCode(ROLES.SUPER_ADMIN);
    if (superAdminRole) {
      if (filter.roleId) {
        if (filter.roleId.toString() === superAdminRole._id.toString()) return { users: [], pagination: buildEmpty(query) };
      } else {
        filter.roleId = { $ne: superAdminRole._id };
      }
    }

    // USER — no access
    if (roleCode === ROLES.USER) {
      throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
    }

    // SHOP_OWNER — only USER accounts linked via customer.userId for lends they created
    if (roleCode === ROLES.SHOP_OWNER) {
      const customerIds = await lendRepository.findDistinctCustomerIdsByCreator(requestingUser._id);
      if (!customerIds.length) return { users: [], pagination: buildEmpty(query) };
      const customers = await customerRepository.findAll({ _id: { $in: customerIds }, userId: { $ne: null } });
      const userIds = customers.map((c) => c.userId).filter(Boolean);
      if (!userIds.length) return { users: [], pagination: buildEmpty(query) };
      filter._id = { $in: userIds };
      const { docs, pagination } = await userRepository.findAll(filter, query);
      return { users: docs.map((u) => u.toSafeObject()), pagination };
    }

    // ADMIN — own shop-mapped + directly created + under-staff created users
    if (roleCode === ROLES.ADMIN) {
      const ownShopIds = (await userShopRepository.findShopIdsByUserId(requestingUser._id)).map(String);
      const createdStaffs = await userRepository.findUserIdsByCreatorAndRole(requestingUser._id, ROLES.STAFF);
      const staffShopIds = (await Promise.all(createdStaffs.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
      const allShopIds = [...new Set([...ownShopIds, ...staffShopIds])];

      const allMappings = (await Promise.all(allShopIds.map((sid) => userShopRepository.findByShopId(sid)))).flat();
      const shopMappedIds = allMappings.map((m) => m.userId?._id?.toString() ?? m.userId?.toString());
      const directlyCreatedIds = (await userRepository.findUserIdsByCreator(requestingUser._id)).map(String);
      const underStaffCreatedIds = (await Promise.all(createdStaffs.map((id) => userRepository.findUserIdsByCreator(id)))).flat().map(String);

      const lendCustomerIds = allShopIds.length ? await lendRepository.findDistinctCustomerIdsByShops(allShopIds) : [];
      const lendLinkedUserIds = lendCustomerIds.length
        ? (await customerRepository.findAll({ _id: { $in: lendCustomerIds }, userId: { $ne: null } })).map((c) => c.userId.toString())
        : [];

      const userIds = [...new Set([...shopMappedIds, ...directlyCreatedIds, ...underStaffCreatedIds, ...lendLinkedUserIds])];
      filter._id = { $in: userIds };
    }

    // STAFF — own shop-mapped + directly created users
    if (roleCode === ROLES.STAFF) {
      const ownShopIds = (await userShopRepository.findShopIdsByUserId(requestingUser._id)).map(String);
      const createdOwners = await userRepository.findUserIdsByCreatorAndRole(requestingUser._id, ROLES.SHOP_OWNER);
      const ownerShopIds = (await Promise.all(createdOwners.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
      const allShopIds = [...new Set([...ownShopIds, ...ownerShopIds])];

      const allMappings = (await Promise.all(allShopIds.map((sid) => userShopRepository.findByShopId(sid)))).flat();
      const shopMappedIds = allMappings.map((m) => m.userId?._id?.toString() ?? m.userId?.toString());
      const directlyCreatedIds = (await userRepository.findUserIdsByCreator(requestingUser._id)).map(String);

      const lendCustomerIds = allShopIds.length ? await lendRepository.findDistinctCustomerIdsByShops(allShopIds) : [];
      const lendLinkedUserIds = lendCustomerIds.length
        ? (await customerRepository.findAll({ _id: { $in: lendCustomerIds }, userId: { $ne: null } })).map((c) => c.userId.toString())
        : [];

      const userIds = [...new Set([...shopMappedIds, ...directlyCreatedIds, ...lendLinkedUserIds])];
      filter._id = { $in: userIds };
    }

    const { docs, pagination } = await userRepository.findAll(filter, query);
    const users = docs.map((u) => {
      const obj = u.toSafeObject();
      if (roleCode === ROLES.STAFF && obj.role?.roleCode === ROLES.USER) _maskUserFields(obj);
      return obj;
    });
    return { users, pagination };
  }

  async getFilterCreators(requestingUser, query = {}) {
    const roleCode = requestingUser.roleId?.roleCode;
    let creatorIds = [];

    if (roleCode === ROLES.SUPER_ADMIN) {
      // All non-deleted users who have created at least one user
      const ids = await User.find({ isDeleted: false }).distinct('createdBy');
      creatorIds = ids.filter(Boolean).map(String);
    } else if (roleCode === ROLES.ADMIN) {
      const ownShopIds = (await userShopRepository.findShopIdsByUserId(requestingUser._id)).map(String);
      const createdStaffs = await userRepository.findUserIdsByCreatorAndRole(requestingUser._id, ROLES.STAFF);
      const staffShopIds = (await Promise.all(createdStaffs.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
      const allShopIds = [...new Set([...ownShopIds, ...staffShopIds])];
      const allMappings = (await Promise.all(allShopIds.map((sid) => userShopRepository.findByShopId(sid)))).flat();
      const visibleIds = [...new Set([
        ...allMappings.map((m) => m.userId?._id?.toString() ?? m.userId?.toString()),
        ...(await userRepository.findUserIdsByCreator(requestingUser._id)).map(String),
        ...(await Promise.all(createdStaffs.map((id) => userRepository.findUserIdsByCreator(id)))).flat().map(String),
        requestingUser._id.toString(),
      ])];
      const ids = await User.find({ _id: { $in: visibleIds }, isDeleted: false }).distinct('createdBy');
      creatorIds = ids.filter(Boolean).map(String).filter((id) => visibleIds.includes(id));
    } else if (roleCode === ROLES.STAFF) {
      const ownShopIds = (await userShopRepository.findShopIdsByUserId(requestingUser._id)).map(String);
      const createdOwners = await userRepository.findUserIdsByCreatorAndRole(requestingUser._id, ROLES.SHOP_OWNER);
      const ownerShopIds = (await Promise.all(createdOwners.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
      const allShopIds = [...new Set([...ownShopIds, ...ownerShopIds])];
      const allMappings = (await Promise.all(allShopIds.map((sid) => userShopRepository.findByShopId(sid)))).flat();
      const visibleIds = [...new Set([
        ...allMappings.map((m) => m.userId?._id?.toString() ?? m.userId?.toString()),
        ...(await userRepository.findUserIdsByCreator(requestingUser._id)).map(String),
        requestingUser._id.toString(),
      ])];
      const ids = await User.find({ _id: { $in: visibleIds }, isDeleted: false }).distinct('createdBy');
      creatorIds = ids.filter(Boolean).map(String).filter((id) => visibleIds.includes(id));
    } else {
      return { creators: [], pagination: buildPaginationMeta(0, 1, 10, 0) };
    }

    if (!creatorIds.length) return { creators: [], pagination: buildPaginationMeta(0, 1, 10, 0) };

    const { docs, pagination } = await userRepository.findCreators(creatorIds, query);
    const creators = docs.map((u) => ({
      _id: u._id,
      name: u.name,
      roleCode: u.roleId?.roleCode ?? null,
      roleName: u.roleId?.roleName ?? null,
      mobileNumbers: u.mobileNumbers,
    }));
    return { creators, pagination };
  }

  async getById(id, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    await this._assertScope(user, requestingUser);
    const obj = user.toSafeObject();
    const requesterRole = requestingUser.roleId?.roleCode;
    if (requesterRole === ROLES.STAFF && obj.role?.roleCode === ROLES.USER) _maskUserFields(obj);
    return obj;
  }

  async update(id, data, requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    const targetRoleCode = user.roleId?.roleCode;
    if (targetRoleCode === ROLES.USER && roleCode !== ROLES.SUPER_ADMIN && roleCode !== ROLES.ADMIN) {
      throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
    }

    await this._assertScope(user, requestingUser);

    if (data.roleId) {
      delete data.roleId;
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

    const updated = await userRepository.updateById(id, { ...data, updatedBy: requestingUser._id });
    if (!updated) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    const refreshed = await userRepository.findById(updated._id);
    return refreshed.toSafeObject();
  }

  async remove(id, requestingUser) {
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });

    await this._assertScope(user, requestingUser);
    await userRepository.softDeleteById(id, requestingUser._id);
  }

  async updateStatus(id, isActive, requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    const user = await userRepository.findById(id);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    const targetRoleCode = user.roleId?.roleCode;
    if (targetRoleCode === ROLES.USER && roleCode !== ROLES.SUPER_ADMIN && roleCode !== ROLES.ADMIN) {
      throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
    }
    await this._assertScope(user, requestingUser);
    await userRepository.updateById(id, { isActive, updatedBy: requestingUser._id });
    const updated = await userRepository.findById(id);
    if (!updated) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    return updated.toSafeObject();
  }

  async updateSettings(userId, settings) {
    const update = {};
    for (const [key, value] of Object.entries(settings)) {
      update[`settings.${key}`] = value;
    }
    if (Object.keys(update).length === 0) {
      throw Object.assign(new Error(MESSAGES.NO_SETTINGS_PROVIDED), { statusCode: 400 });
    }
    if (settings.isDefault === undefined) {
      update['settings.isDefault'] = false;
    }
    update.updatedBy = userId;
    await userRepository.updateSettings(userId, update);
    const user = await userRepository.findById(userId);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    return user.toSafeObject();
  }

  async _assertScope(targetUser, requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    if (roleCode === ROLES.SUPER_ADMIN) return;

    const HIERARCHY = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF, ROLES.SHOP_OWNER, ROLES.USER];
    const requesterLevel = HIERARCHY.indexOf(roleCode);
    const targetRoleCode = targetUser.roleId?.roleCode;
    const targetLevel = HIERARCHY.indexOf(targetRoleCode);

    if (targetLevel !== -1 && targetLevel <= requesterLevel) {
      throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
    }

    // SHOP_OWNER — can only access USER-role targets linked via their own lends
    if (roleCode === ROLES.SHOP_OWNER) {
      if (targetRoleCode !== ROLES.USER) throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
      const customers = await customerRepository.findAll({ userId: targetUser._id });
      const customerId = customers[0]?._id;
      if (!customerId) throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
      const lendExists = await lendRepository.findOne({ customerId, createdBy: requestingUser._id });
      if (!lendExists) throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
      return;
    }

    if (roleCode === ROLES.ADMIN || roleCode === ROLES.STAFF) {
      const ownShopIds = (await userShopRepository.findShopIdsByUserId(requestingUser._id)).map(String);
      let allShopIds = [...ownShopIds];
      let allSubCreatorIds = [];

      if (roleCode === ROLES.ADMIN) {
        const createdStaffs = await userRepository.findUserIdsByCreatorAndRole(requestingUser._id, ROLES.STAFF);
        const staffShopIds = (await Promise.all(createdStaffs.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
        allShopIds = [...new Set([...allShopIds, ...staffShopIds])];
        allSubCreatorIds = createdStaffs.map(String);
      } else {
        const createdOwners = await userRepository.findUserIdsByCreatorAndRole(requestingUser._id, ROLES.SHOP_OWNER);
        const ownerShopIds = (await Promise.all(createdOwners.map((id) => userShopRepository.findShopIdsByUserId(id)))).flat().map(String);
        allShopIds = [...new Set([...allShopIds, ...ownerShopIds])];
        allSubCreatorIds = createdOwners.map(String);
      }

      // USER-role: not in user_shops — check via lend → customer → shopId
      if (targetRoleCode === ROLES.USER) {
        const customers = await customerRepository.findAll({ userId: targetUser._id });
        const customerId = customers[0]?._id;
        if (!customerId) throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
        const lendShopIds = (await lendRepository.findDistinctShopIdsByCustomer(customerId)).map(String);
        const hasOverlap = lendShopIds.some((id) => allShopIds.includes(id));
        if (!hasOverlap) throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
        return;
      }

      const targetShopIds = (await userShopRepository.findShopIdsByUserId(targetUser._id)).map(String);
      const hasOverlap = targetShopIds.some((id) => allShopIds.includes(id));
      const targetCreatedBy = targetUser.createdBy?._id?.toString() ?? targetUser.createdBy?.toString();
      const wasCreatedByMe = targetCreatedBy === requestingUser._id.toString();
      const wasCreatedBySubCreator = allSubCreatorIds.includes(targetCreatedBy);
      if (!hasOverlap && !wasCreatedByMe && !wasCreatedBySubCreator) {
        throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
      }
    }
  }
}

module.exports = new UserService();
