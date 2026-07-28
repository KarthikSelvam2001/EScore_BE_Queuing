const Permission = require('../models/permission.model');

class PermissionRepository {
  findAll() {
    return Permission.find().sort({ module: 1, action: 1 });
  }

  findById(id) {
    return Permission.findById(id);
  }

  findByCode(permissionCode) {
    return Permission.findOne({ permissionCode });
  }

  findByModule(module) {
    return Permission.find({ module });
  }

  findByCodes(codes) {
    return Permission.find({ permissionCode: { $in: codes } });
  }

  findByIds(ids) {
    return Permission.find({ _id: { $in: ids } });
  }

  create(data) {
    const permission = new Permission(data);
    return permission.save();
  }

  insertMany(data) {
    return Permission.insertMany(data, { ordered: false });
  }

  updateById(id, data) {
    return Permission.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  }

  deleteById(id) {
    return Permission.findByIdAndDelete(id);
  }
}

module.exports = new PermissionRepository();
