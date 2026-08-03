const Lend = require('../models/lend.model');

class LendRepository {
  create(data) {
    return Lend.create(data);
  }

  findAll(filter = {}) {
    return Lend.find(filter)
      .populate('customerId', 'name aadhaarNumber mobileNumbers')
      .populate('createdBy', 'name mobileNumbers')
      .sort({ createdAt: -1 });
  }

  findById(id) {
    return Lend.findById(id)
      .populate('customerId', 'name aadhaarNumber mobileNumbers')
      .populate('createdBy', 'name mobileNumbers');
  }

  findByCustomerIdWithFilter(customerId, filter = {}) {
    return Lend.find({ customerId, ...filter });
  }

  findSummaryByCustomerId(customerId) {
    return Lend.find({ customerId }).select('lendAmount status');
  }

  findByCustomerId(customerId) {
    return Lend.find({ customerId });
  }

  updateStatus(id, status) {
    return Lend.findByIdAndUpdate(id, { status }, { new: true });
  }

  updateById(id, data) {
    return Lend.findByIdAndUpdate(id, data, { new: true });
  }
}

module.exports = new LendRepository();
