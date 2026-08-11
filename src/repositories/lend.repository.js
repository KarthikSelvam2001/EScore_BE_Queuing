const Lend = require('../models/lend.model');

class LendRepository {
  findOne(filter = {}) {
    return Lend.findOne(filter);
  }

  create(data) {
    return Lend.create(data);
  }

  findAll(filter = {}) {
    return Lend.find(filter)
      .populate('customerId', 'name aadhaarNumber mobileNumbers addresses')
      .populate('createdBy', 'name mobileNumbers')
      .populate('shopId', 'shopName shopCode')
      .sort({ createdAt: -1 });
  }

  findById(id) {
    return Lend.findById(id)
      .populate('customerId', 'name aadhaarNumber mobileNumbers addresses')
      .populate('createdBy', 'name mobileNumbers')
      .populate('shopId', 'shopName shopCode');
  }

  findByCustomerIdWithFilter(customerId, filter = {}) {
    return Lend.find({ customerId, ...filter });
  }

  findSummaryByCustomerId(customerId) {
    return Lend.find({ customerId }).select('lendAmount status');
  }

  findByCustomerId(customerId) {
    return Lend.find({ customerId })
      .select('lendAmount endDate status remarks hasGst gstInvoiceNumber gstBillFile createdAt')
      .sort({ createdAt: -1 });
  }

  findDistinctCustomerIdsByCreator(createdBy) {
    return Lend.find({ createdBy }).distinct('customerId');
  }

  updateStatus(id, status) {
    return Lend.findByIdAndUpdate(id, { status }, { new: true });
  }

  updateById(id, data) {
    return Lend.findByIdAndUpdate(id, data, { new: true });
  }
}

module.exports = new LendRepository();
