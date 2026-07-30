const Customer = require('../models/customer.model');

class CustomerRepository {
  findByMobile(mobileNumber)      { return Customer.findOne({ mobileNumber }); }
  findById(id)                    { return Customer.findById(id); }
  create(data)                    { return Customer.create(data); }
  updateOtp(id, code, expiresAt)  { return Customer.findByIdAndUpdate(id, { otp: { code, expiresAt } }, { new: true }); }
  setVerified(id)                 { return Customer.findByIdAndUpdate(id, { isVerified: true, 'otp.code': null }, { new: true }); }
}

module.exports = new CustomerRepository();
