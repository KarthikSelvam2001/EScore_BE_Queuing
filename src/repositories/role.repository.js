const Role = require('../models/role.model');

class RoleRepository {
  _withPopulate(query) {
    return query.populate('permissions');
  }

  findAll(filter = {}) {
    return this._withPopulate(Role.find(filter)).sort({ roleName: 1 });
  }

  findById(id) {
    return this._withPopulate(Role.findById(id));
  }

  findByCode(roleCode) {
    return this._withPopulate(Role.findOne({ roleCode: roleCode.toUpperCase() }));
  }

  // Lean version — only _id + roleCode, no permission populate (used for ID lookups)
  findByCodeLean(roleCode) {
    return Role.findOne({ roleCode: roleCode.toUpperCase() }).select('_id roleCode').lean();
  }

  create(data) {
    const role = new Role(data);
    return role.save();
  }

  updateById(id, data) {
    return this._withPopulate(
      Role.findByIdAndUpdate(id, data, { new: true, runValidators: true })
    );
  }

  assignPermissions(id, permissionIds) {
    return this._withPopulate(
      Role.findByIdAndUpdate(id, { $set: { permissions: permissionIds } }, { new: true })
    );
  }

  addPermission(id, permissionId) {
    return this._withPopulate(
      Role.findByIdAndUpdate(id, { $addToSet: { permissions: permissionId } }, { new: true })
    );
  }

  removePermission(id, permissionId) {
    return this._withPopulate(
      Role.findByIdAndUpdate(id, { $pull: { permissions: permissionId } }, { new: true })
    );
  }

  deleteById(id) {
    return Role.findByIdAndDelete(id);
  }
}

module.exports = new RoleRepository();
