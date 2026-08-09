const lendRepo = require('../repositories/lend.repository');
const customerRepo = require('../repositories/customer.repository');
const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const smsService = require('./sms.service');
const auditLogService = require('./auditLog.service');
const { MESSAGES, HTTP_STATUS, ROLES, CREDIT_SCORE, AUTH } = require('../utils/constants');
const crypto = require('crypto');

const LEND_OTP_EXPIRY_MINUTES = 5;

// ── helpers ───────────────────────────────────────────────────────────────────

const _generateOtp = () => crypto.randomInt(1000, 9999).toString();

const _findOrCreateCustomer = async (name, aadhaarNumber, mobileNumbers, addresses) => {
  const primaryMobile = mobileNumbers.find((m) => m.isPrimary)?.number;
  if (!primaryMobile) {
    const err = new Error('Primary mobile number is required');
    err.statusCode = 400;
    throw err;
  }

  let customer = await customerRepo.findByPrimaryMobile(primaryMobile);
  const customerByAadhaar = await customerRepo.findByAadhaar(aadhaarNumber);

  if (customer && customerByAadhaar && customer._id.toString() !== customerByAadhaar._id.toString()) {
    const err = new Error(MESSAGES.AADHAAR_PHONE_MISMATCH);
    err.statusCode = 409;
    throw err;
  }

  if (!customer && customerByAadhaar) {
    const existingPrimary = customerByAadhaar.mobileNumbers.find((m) => m.isPrimary)?.number;
    if (existingPrimary && existingPrimary !== primaryMobile) {
      const err = new Error(MESSAGES.AADHAAR_PHONE_MISMATCH);
      err.statusCode = 409;
      throw err;
    }
  }

  if (!customer) {
    customer = await customerRepo.create({ name, aadhaarNumber, mobileNumbers, addresses });
  }

  return customer;
};

// ── Step 1: send OTP to customer primary mobile ───────────────────────────────

const requestOtp = async (primaryMobile, lendData, userId, shopId) => {
  let customer = await customerRepo.findByPrimaryMobile(primaryMobile);
  if (!customer) {
    const err = new Error(MESSAGES.CUSTOMER_NOT_FOUND);
    err.statusCode = 404;
    throw err;
  }

  const otp = _generateOtp();
  const expiresAt = new Date(Date.now() + LEND_OTP_EXPIRY_MINUTES * 60 * 1000);
  await customerRepo.updateOtp(customer._id, otp, expiresAt);
  await customerRepo.updatePendingLend(customer._id, { ...lendData, createdBy: userId, shopId: shopId || null });
  await smsService.sendOtp(primaryMobile, otp);

  return { message: 'OTP sent to customer mobile', mobileNumber: primaryMobile };
};

// ── Step 2: verify OTP + create lend ─────────────────────────────────────────

const verifyOtpAndCreate = async (primaryMobile, otp) => {
  const customer = await customerRepo.findByPrimaryMobile(primaryMobile);
  if (!customer) {
    const err = new Error(MESSAGES.CUSTOMER_NOT_FOUND);
    err.statusCode = 404;
    throw err;
  }

  const isStaticBypass = ['development', 'test'].includes(process.env.NODE_ENV) && otp === AUTH.STATIC_OTP;
  if (!isStaticBypass) {
    if (!customer.otp?.code) {
      const err = new Error(MESSAGES.INVALID_OTP);
      err.statusCode = 400;
      throw err;
    }
    if (new Date() > new Date(customer.otp.expiresAt)) {
      const err = new Error(MESSAGES.OTP_EXPIRED);
      err.statusCode = 400;
      throw err;
    }
    if (customer.otp.code !== otp) {
      const err = new Error(MESSAGES.INVALID_OTP);
      err.statusCode = 400;
      throw err;
    }
  }

  const pending = customer.pendingLend;
  if (!pending?.lendAmount || !pending?.endDate) {
    const err = new Error('No pending lend found. Please call request-otp first.');
    err.statusCode = 400;
    throw err;
  }

  await customerRepo.setVerified(customer._id);
  await customerRepo.clearPendingLend(customer._id);

  const { lendAmount, endDate, remarks, hasGst, gstInvoiceNumber, gstBillFile, createdBy, shopId } = pending;

  const lend = await lendRepo.create({
    customerId: customer._id,
    createdBy,
    shopId: shopId || null,
    lendAmount,
    endDate,
    remarks: remarks || null,
    hasGst: hasGst === true,
    gstInvoiceNumber: hasGst === true ? (gstInvoiceNumber || null) : null,
    gstBillFile: hasGst === true ? (gstBillFile || null) : null,
    confirmed: true,
  });

  auditLogService.log({ userId: createdBy, action: 'create', module: 'lend', newData: lend.toObject(), ipAddress: null });

  const primaryAddr = customer.addresses?.[0];
  return {
    message: 'Invoice Generated!',
    lend: {
      _id: lend._id,
      customer: {
        name: customer.name,
        aadhaarNumber: customer.aadhaarNumber
          ? `XXXX XXXX ${customer.aadhaarNumber.slice(-4)}`
          : null,
        primaryMobile,
        address1: primaryAddr
          ? `${primaryAddr.address}, ${primaryAddr.city} - ${primaryAddr.pincode}`
          : null,
      },
      lendAmount: lend.lendAmount,
      endDate: lend.endDate,
      remarks: lend.remarks,
      gstInvoiceNumber: lend.gstInvoiceNumber,
      status: lend.status,
      createdAt: lend.createdAt,
    },
  };
};

// ── Create (direct — no OTP, used internally / admin) ────────────────────────

const create = async (data, userId, shopId) => {
  const { name, aadhaarNumber, mobileNumbers, addresses, lendAmount, endDate, remarks, hasGst, gstInvoiceNumber, gstBillFile, confirmed } = data;

  if (confirmed !== true) {
    const err = new Error('You must confirm the lend terms to proceed');
    err.statusCode = 400;
    throw err;
  }

  const customer = await _findOrCreateCustomer(name, aadhaarNumber, mobileNumbers, addresses);

  const lend = await lendRepo.create({
    customerId: customer._id,
    createdBy: userId,
    shopId: shopId || null,
    lendAmount,
    endDate,
    remarks: remarks || null,
    hasGst: hasGst === true,
    gstInvoiceNumber: hasGst === true ? (gstInvoiceNumber || null) : null,
    gstBillFile: hasGst === true ? (gstBillFile || null) : null,
    confirmed,
  });

  auditLogService.log({ userId, action: 'create', module: 'lend', newData: lend.toObject(), ipAddress: null });
  return lend;
};

// ── GET /lends (list) ─────────────────────────────────────────────────────────

// Recursively collect all shopIds accessible to a user based on hierarchy
const _collectShopIds = async (userId, roleCode) => {
  const { ADMIN, STAFF } = ROLES;
  const ownShopIds = await userShopRepository.findShopIdsByUserId(userId);

  if (roleCode === ADMIN) {
    // ADMIN: own shops + shops of all STAFFs they created
    const createdStaffs = await userRepository.findUserIdsByCreatorAndRole(userId, STAFF);
    const staffShopIds = await Promise.all(
      createdStaffs.map((staffId) => userShopRepository.findShopIdsByUserId(staffId))
    );
    return [...new Set([...ownShopIds, ...staffShopIds.flat()].map(String))];
  }

  if (roleCode === STAFF) {
    // STAFF: own shops + shops of SHOP_OWNERs they created
    const createdOwners = await userRepository.findUserIdsByCreatorAndRole(userId, ROLES.SHOP_OWNER);
    const ownerShopIds = await Promise.all(
      createdOwners.map((ownerId) => userShopRepository.findShopIdsByUserId(ownerId))
    );
    return [...new Set([...ownShopIds, ...ownerShopIds.flat()].map(String))];
  }

  return ownShopIds.map(String);
};

const getAll = async (user) => {
  const { SHOP_OWNER, ADMIN, STAFF } = ROLES;
  const roleCode = user.roleId?.roleCode;

  if (roleCode === ROLES.SUPER_ADMIN) return lendRepo.findAll({});

  if (roleCode === SHOP_OWNER) return lendRepo.findAll({ createdBy: user._id });

  if (roleCode === ADMIN || roleCode === STAFF) {
    const shopIds = await _collectShopIds(user._id, roleCode);
    return lendRepo.findAll({ shopId: { $in: shopIds } });
  }

  return lendRepo.findAll({ createdBy: user._id });
};

// ── GET /lends/:id ────────────────────────────────────────────────────────────

const getById = async (id, user) => {
  const lend = await lendRepo.findById(id);
  if (!lend) {
    const err = new Error(MESSAGES.LEND_NOT_FOUND);
    err.statusCode = HTTP_STATUS.NOT_FOUND;
    throw err;
  }

  const roleCode = user.roleId?.roleCode;
  const { SHOP_OWNER, ADMIN, STAFF } = ROLES;

  if (roleCode === SHOP_OWNER && lend.createdBy._id?.toString() !== user._id.toString()) {
    const err = new Error(MESSAGES.ACCESS_DENIED);
    err.statusCode = 403;
    throw err;
  }

  if (roleCode === ADMIN || roleCode === STAFF) {
    const shopIds = await _collectShopIds(user._id, roleCode);
    const lendShopId = lend.shopId?._id?.toString() ?? lend.shopId?.toString();
    if (!shopIds.includes(lendShopId)) {
      const err = new Error(MESSAGES.ACCESS_DENIED);
      err.statusCode = 403;
      throw err;
    }
  }

  return lend;
};

// ── POST /lends/summary ───────────────────────────────────────────────────────

const getSummary = async (primaryMobile, filters = {}) => {
  const customer = await customerRepo.findByPrimaryMobile(primaryMobile);
  if (!customer) {
    const err = new Error(MESSAGES.CUSTOMER_NOT_FOUND);
    err.statusCode = 404;
    throw err;
  }

  const allLends = await lendRepo.findSummaryByCustomerId(customer._id);

  const totalLend = allLends.length;
  const completed = allLends.filter((l) => l.status === 'completed').length;
  const overdue = allLends.filter((l) => l.status === 'overdue').length;

  const creditScore = Math.max(0, 100 - overdue * 10);
  const { label: scoreLabel } = CREDIT_SCORE.SCORE_LABELS.find(
    (r) => creditScore >= r.min && creditScore <= r.max
  ) || { label: 'Very Poor' };

  const completedLends = allLends.filter((l) => l.status === 'completed');
  const overdueLends   = allLends.filter((l) => l.status === 'overdue');

  const buildBreakdown = (lendSet) =>
    CREDIT_SCORE.LEND_BREAKDOWN_RANGES.map(({ label, min, max }) => ({
      label,
      count: lendSet.filter((l) => l.lendAmount >= min && l.lendAmount <= max).length,
    }));

  const lendBreakdown = {};
  if (filters.totalLend) lendBreakdown.totalLend  = buildBreakdown(allLends);
  if (filters.completed) lendBreakdown.completed  = buildBreakdown(completedLends);
  if (filters.overdue)   lendBreakdown.overdue    = buildBreakdown(overdueLends);
  if (!filters.totalLend && !filters.completed && !filters.overdue)
    lendBreakdown.totalLend = buildBreakdown(allLends);

  // Build filtered lends based on requested flags
  let filteredLends = null;
  if (filters.totalLend || filters.completed || filters.overdue) {
    const statusFilter = [];
    if (filters.completed) statusFilter.push('completed');
    if (filters.overdue)   statusFilter.push('overdue');

    // totalLend = all lends regardless of status
    if (filters.totalLend) {
      filteredLends = await lendRepo.findAll({ customerId: customer._id });
    } else {
      filteredLends = await lendRepo.findAll({ customerId: customer._id, status: { $in: statusFilter } });
    }
  }

  const response = {
    mobileNumber: primaryMobile,
    customer: { name: customer.name, aadhaarNumber: customer.aadhaarNumber },
    creditScore,
    scoreLabel,
    totalLend,
    completed,
    overdue,
    lendBreakdown,
  };

  if (filteredLends !== null) response.lends = filteredLends;

  return response;
};

module.exports = { create, requestOtp, verifyOtpAndCreate, getAll, getById, getSummary };
