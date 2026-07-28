const permissionRepository = require('../repositories/permission.repository');
const { PERMISSIONS } = require('../utils/constants');

class PermissionService {
  async getAll() {
    return permissionRepository.findAll();
  }

  async getById(id) {
    const permission = await permissionRepository.findById(id);
    if (!permission) {
      const error = new Error('Permission not found');
      error.statusCode = 404;
      throw error;
    }
    return permission;
  }

  async create(data) {
    const code = `${data.module}.${data.action}`.toLowerCase();
    const existing = await permissionRepository.findByCode(code);
    if (existing) {
      const error = new Error('Permission already exists');
      error.statusCode = 409;
      throw error;
    }
    return permissionRepository.create(data);
  }

  async update(id, data) {
    await this.getById(id);

    if (data.module || data.action) {
      const current = await permissionRepository.findById(id);
      const module = data.module || current.module;
      const action = data.action || current.action;
      const code = `${module}.${action}`.toLowerCase();

      const existing = await permissionRepository.findByCode(code);
      if (existing && existing._id.toString() !== id) {
        const error = new Error('Permission with this module and action already exists');
        error.statusCode = 409;
        throw error;
      }
      data.permissionCode = code;
    }

    return permissionRepository.updateById(id, data);
  }

  async remove(id) {
    await this.getById(id);
    return permissionRepository.deleteById(id);
  }

  async seedDefaults() {
    const results = await permissionRepository.insertMany(PERMISSIONS.DEFAULTS);
    return results;
  }
}

module.exports = new PermissionService();
