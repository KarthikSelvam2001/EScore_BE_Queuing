const Lend = require('../models/lend.model');

class LendRepository {
  create(data) {
    return Lend.create(data);
  }
  findAll(filter = {}) {
    return Lend.find(filter)
      .populate('customerId', 'mobileNumber')
      .populate('createdBy', 'name username')
      .sort({ createdAt: -1 });
  }
  findById(id) {
    return Lend.findById(id)
      .populate('customerId', 'mobileNumber')
      .populate('createdBy', 'name username');
  }
  findByCustomerId(customerId) {
    return Lend.find({ customerId });
  }
  findByAadhaar(aadhaarNumber) {
    return Lend.findOne({ aadhaarNumber });
  }
  findByPhone(phoneNumber) {
    return Lend.findOne({ phoneNumber });
  }
  updateStatus(id, status) {
    return Lend.findByIdAndUpdate(id, { status }, { new: true });
  }
}

module.exports = new LendRepository();
