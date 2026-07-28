const Role = require('../models/role.model');

class RoleRepository {
  findAll(filter = {}) {
    return Role.find(filter).populate('permissions').sort({ roleName: 1 });
  }

  findById(id) {
    return Role.findById(id).populate('permissions');
  }

  findByCode(roleCode) {
    return Role.findOne({ roleCode: roleCode.toUpperCase() }).populate('permissions');
  }

  findByOrganization(organizationId) {
    return Role.find({
      $or: [{ organizationId }, { isSystemRole: true }],
      isActive: true,
    }).populate('permissions');
  }

  create(data) {
    const role = new Role(data);
    return role.save();
  }

  updateById(id, data) {
    return Role.findByIdAndUpdate(id, data, { new: true, runValidators: true }).populate(
      'permissions'
    );
  }

  assignPermissions(id, permissionIds) {
    return Role.findByIdAndUpdate(
      id,
      { $set: { permissions: permissionIds } },
      { new: true }
    ).populate('permissions');
  }

  deleteById(id) {
    return Role.findByIdAndDelete(id);
  }
}

module.exports = new RoleRepository();
