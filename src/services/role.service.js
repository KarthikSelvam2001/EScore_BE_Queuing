const roleRepository = require('../repositories/role.repository');
const permissionRepository = require('../repositories/permission.repository');
const { MESSAGES } = require('../utils/constants');

class RoleService {
  async getAll() {
    return roleRepository.findAll({});
  }

  async getById(id) {
    const role = await roleRepository.findById(id);
    if (!role) {
      const error = new Error(MESSAGES.ROLE_NOT_FOUND);
      error.statusCode = 404;
      throw error;
    }
    return role;
  }

  async create(data) {
    const existing = await roleRepository.findByCode(data.roleCode);
    if (existing) {
      const error = new Error(MESSAGES.ROLE_CODE_EXISTS);
      error.statusCode = 409;
      throw error;
    }
    return roleRepository.create(data);
  }

  async update(id, data) {
    const role = await this.getById(id);

    if (role.isSystemRole) {
      const error = new Error(MESSAGES.ROLE_SYSTEM_MODIFY);
      error.statusCode = 403;
      throw error;
    }

    if (data.roleCode) {
      const existing = await roleRepository.findByCode(data.roleCode);
      if (existing && existing._id.toString() !== id) {
        const error = new Error(MESSAGES.ROLE_CODE_EXISTS);
        error.statusCode = 409;
        throw error;
      }
    }

    return roleRepository.updateById(id, data);
  }

  async remove(id) {
    const role = await this.getById(id);

    if (role.isSystemRole) {
      const error = new Error(MESSAGES.ROLE_SYSTEM_DELETE);
      error.statusCode = 403;
      throw error;
    }

    return roleRepository.deleteById(id);
  }

  async assignPermissions(id, permissionIds) {
    await this.getById(id);
    const permissions = await permissionRepository.findByIds(permissionIds);
    if (permissions.length !== permissionIds.length) {
      const error = new Error(MESSAGES.PERMISSION_NOT_FOUND);
      error.statusCode = 404;
      throw error;
    }
    return roleRepository.assignPermissions(id, permissionIds);
  }

  // PATCH — add or remove a single permission from a role
  async updatePermission(id, permissionId, action) {
    await this.getById(id);
    const permission = await permissionRepository.findById(permissionId);
    if (!permission) {
      const error = new Error(MESSAGES.PERMISSION_NOT_FOUND);
      error.statusCode = 404;
      throw error;
    }
    if (action === 'add') return roleRepository.addPermission(id, permissionId);
    if (action === 'remove') return roleRepository.removePermission(id, permissionId);
    const error = new Error('action must be add or remove');
    error.statusCode = 400;
    throw error;
  }
}

module.exports = new RoleService();
