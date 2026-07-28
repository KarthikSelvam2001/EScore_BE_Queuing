const Organization = require('../models/organization.model');

class OrganizationRepository {
  findAll() {
    return Organization.find().sort({ name: 1 });
  }

  findById(id) {
    return Organization.findById(id);
  }

  findByCode(code) {
    return Organization.findOne({ code: code.toUpperCase() });
  }

  findByEmail(email) {
    return Organization.findOne({ email: email.toLowerCase() });
  }

  create(data) {
    const organization = new Organization(data);
    return organization.save();
  }

  updateById(id, data) {
    return Organization.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  }

  softDeleteById(id) {
    return Organization.findByIdAndUpdate(id, { deletedAt: new Date() }, { new: true });
  }

  updateStatus(id, status) {
    return Organization.findByIdAndUpdate(id, { status }, { new: true });
  }
}

module.exports = new OrganizationRepository();
