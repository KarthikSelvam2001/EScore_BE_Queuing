const lendRepo = require('../repositories/lend.repository');
const customerRepo = require('../repositories/customer.repository');
const auditLogService = require('./auditLog.service');
const { MESSAGES, HTTP_STATUS, ROLES } = require('../utils/constants');

const create = async (data, userId, organizationId) => {
  // find or create customer by phoneNumber
  let customer = await customerRepo.findByMobile(data.phoneNumber);
  if (!customer) {
    customer = await customerRepo.create({ mobileNumber: data.phoneNumber });
  }

  // aadhaarNumber must always link to the same phoneNumber
  const existingByAadhaar = await lendRepo.findByAadhaar(data.aadhaarNumber);
  if (existingByAadhaar && existingByAadhaar.phoneNumber !== data.phoneNumber) {
    const err = new Error(MESSAGES.AADHAAR_PHONE_MISMATCH);
    err.statusCode = 409;
    throw err;
  }

  // phoneNumber must always link to the same aadhaarNumber
  const existingByPhone = await lendRepo.findByPhone(data.phoneNumber);
  if (existingByPhone && existingByPhone.aadhaarNumber !== data.aadhaarNumber) {
    const err = new Error(MESSAGES.PHONE_AADHAAR_MISMATCH);
    err.statusCode = 409;
    throw err;
  }

  const lend = await lendRepo.create({
    ...data,
    customerId: customer._id,
    createdBy: userId,
    organizationId: organizationId || null,
  });

  auditLogService.log(userId, 'create', 'lend', null, lend.toObject());
  return lend;
};

const getAll = async (user) => {
  const { ORG_ADMIN, ADMIN, SHOP_OWNER } = ROLES;
  const roleCode = user.roleId?.roleCode;

  let filter = {};
  if (roleCode === SHOP_OWNER) {
    filter = { createdBy: user._id };
  } else if (roleCode === ORG_ADMIN || roleCode === ADMIN) {
    filter = { organizationId: user.organizationId };
  }
  // SUPER_ADMIN → no filter, sees all

  return lendRepo.findAll(filter);
};

const getById = async (id) => {
  const lend = await lendRepo.findById(id);
  if (!lend) {
    const err = new Error(MESSAGES.LEND_NOT_FOUND);
    err.status = HTTP_STATUS.NOT_FOUND;
    throw err;
  }
  return lend;
};

module.exports = { create, getAll, getById };
