const lendRepo = require('../repositories/lend.repository');
const customerRepo = require('../repositories/customer.repository');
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

const requestOtp = async (primaryMobile) => {
  let customer = await customerRepo.findByPrimaryMobile(primaryMobile);
  if (!customer) {
    const err = new Error(MESSAGES.CUSTOMER_NOT_FOUND);
    err.statusCode = 404;
    throw err;
  }

  const otp = _generateOtp();
  const expiresAt = new Date(Date.now() + LEND_OTP_EXPIRY_MINUTES * 60 * 1000);
  await customerRepo.updateOtp(customer._id, otp, expiresAt);
  await smsService.sendOtp(primaryMobile, otp);

  return { message: 'OTP sent to customer mobile', mobileNumber: primaryMobile };
};

// ── Step 2: verify OTP + create lend ─────────────────────────────────────────

const verifyOtpAndCreate = async (primaryMobile, otp, lendData, userId, shopId) => {
  const customer = await customerRepo.findByPrimaryMobile(primaryMobile);
  if (!customer) {
    const err = new Error(MESSAGES.CUSTOMER_NOT_FOUND);
    err.statusCode = 404;
    throw err;
  }

  // Static bypass in development
  if (otp !== AUTH.STATIC_OTP || process.env.NODE_ENV !== 'development') {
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

  await customerRepo.setVerified(customer._id);

  const { lendAmount, endDate, remarks, hasGst, gstInvoiceNumber, gstBillFile } = lendData;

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
    confirmed: true,
  });

  auditLogService.log({ userId, action: 'create', module: 'lend', newData: lend.toObject(), ipAddress: null });

  // Return invoice-style response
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

const getAll = async (user) => {
  const { SHOP_OWNER, ADMIN } = ROLES;
  const roleCode = user.roleId?.roleCode;

  let filter = {};
  if (roleCode === SHOP_OWNER) filter = { createdBy: user._id };
  else if (roleCode === ADMIN) filter = { shopId: user.shopId?._id ?? user.shopId };

  return lendRepo.findAll(filter);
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
  const { SHOP_OWNER, ADMIN } = ROLES;

  if (roleCode === SHOP_OWNER && lend.createdBy._id?.toString() !== user._id.toString()) {
    const err = new Error(MESSAGES.ACCESS_DENIED);
    err.statusCode = 403;
    throw err;
  }

  if (roleCode === ADMIN) {
    const lendShopId = lend.shopId?._id?.toString() ?? lend.shopId?.toString();
    const userShopId = user.shopId?._id?.toString() ?? user.shopId?.toString();
    if (lendShopId && lendShopId !== userShopId) {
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
