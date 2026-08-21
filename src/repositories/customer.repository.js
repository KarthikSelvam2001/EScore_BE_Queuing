const Customer = require('../models/customer.model');

class CustomerRepository {
  findByPrimaryMobile(number) {
    return Customer.findOne({ mobileNumbers: { $elemMatch: { number, isPrimary: true } } });
  }

  findByAnyMobile(number) {
    return Customer.findOne({ 'mobileNumbers.number': number });
  }

  findByAadhaar(aadhaarNumber) {
    return Customer.findOne({ aadhaarNumber });
  }

  findById(id) {
    return Customer.findById(id);
  }

  findAll(filter = {}) {
    return Customer.find(filter).sort({ createdAt: -1 });
  }

  create(data) {
    return Customer.create(data);
  }

  updateById(id, data) {
    return Customer.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  }

  updateOtp(id, code, expiresAt) {
    return Customer.findByIdAndUpdate(id, { otp: { code, expiresAt } }, { new: true });
  }

  updateOtpAndDetails(id, code, expiresAt, details = {}) {
    return Customer.findByIdAndUpdate(id, { otp: { code, expiresAt }, ...details }, { new: true });
  }

  updatePendingLend(id, pendingLend) {
    return Customer.findByIdAndUpdate(id, { pendingLend }, { new: true });
  }

  updateOtpAndPendingLend(id, code, expiresAt, pendingLend, details = {}) {
    return Customer.findByIdAndUpdate(id, { otp: { code, expiresAt }, pendingLend, ...details }, { new: true });
  }

  clearPendingLend(id) {
    return Customer.findByIdAndUpdate(id, { pendingLend: {} }, { new: true });
  }

  setVerifiedAndClearPending(id) {
    return Customer.findByIdAndUpdate(id, { isVerified: true, 'otp.code': null, pendingLend: {} }, { new: true });
  }

  setVerified(id) {
    return Customer.findByIdAndUpdate(id, { isVerified: true, 'otp.code': null }, { new: true });
  }

  updateOtpAndPendingPayment(id, code, expiresAt, pendingPayment) {
    return Customer.findByIdAndUpdate(
      id,
      { otp: { code, expiresAt }, pendingPayment },
      { new: true }
    );
  }

  clearPendingPayment(id) {
    return Customer.findByIdAndUpdate(
      id,
      { 'otp.code': null, 'otp.expiresAt': null, pendingPayment: { lendId: null, amount: null, remarks: null, paidAt: null } },
      { new: true }
    );
  }

  linkUserId(id, userId) {
    return Customer.findByIdAndUpdate(id, { userId }, { new: true });
  }
}

module.exports = new CustomerRepository();
