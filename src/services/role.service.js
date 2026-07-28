const roleRepository = require('../repositories/role.repository');
const permissionRepository = require('../repositories/permission.repository');

class RoleService {
  async getAll(organizationId) {
    const filter = organizationId
      ? { $or: [{ organizationId }, { isSystemRole: true }] }
      : {};
    return roleRepository.findAll(filter);
  }

  async getById(id) {
    const role = await roleRepository.findById(id);
    if (!role) {
      const error = new Error('Role not found');
      error.statusCode = 404;
      throw error;
    }
    return role;
  }

  async create(data) {
    const existing = await roleRepository.findByCode(data.roleCode);
    if (existing) {
      const error = new Error('Role code already exists');
      error.statusCode = 409;
      throw error;
    }
    return roleRepository.create(data);
  }

  async update(id, data) {
    const role = await this.getById(id);

    if (role.isSystemRole) {
      const error = new Error('System roles cannot be modified');
      error.statusCode = 403;
      throw error;
    }

    if (data.roleCode) {
      const existing = await roleRepository.findByCode(data.roleCode);
      if (existing && existing._id.toString() !== id) {
        const error = new Error('Role code already exists');
        error.statusCode = 409;
        throw error;
      }
    }

    return roleRepository.updateById(id, data);
  }

  async remove(id) {
    const role = await this.getById(id);

    if (role.isSystemRole) {
      const error = new Error('System roles cannot be deleted');
      error.statusCode = 403;
      throw error;
    }

    return roleRepository.deleteById(id);
  }

  async assignPermissions(id, permissionIds) {
    await this.getById(id);

    const permissions = await permissionRepository.findByIds(permissionIds);
    if (permissions.length !== permissionIds.length) {
      const error = new Error('One or more permissions not found');
      error.statusCode = 404;
      throw error;
    }

    return roleRepository.assignPermissions(id, permissionIds);
  }
}

module.exports = new RoleService();
