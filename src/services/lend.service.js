const lendRepo = require('../repositories/lend.repository');
const customerRepo = require('../repositories/customer.repository');
const userRepository = require('../repositories/user.repository');
const userShopRepository = require('../repositories/userShop.repository');
const roleRepository = require('../repositories/role.repository');
const smsService = require('./sms.service');
const auditLogService = require('./auditLog.service');
const { MESSAGES, HTTP_STATUS, ROLES, CREDIT_SCORE, AUTH } = require('../utils/constants');
const crypto = require('crypto');

const LEND_OTP_EXPIRY_MINUTES = 5;

// ── Guard: customer mobile must belong to USER role or have no account ────────
const _assertCustomerMobileRole = async (primaryMobile) => {
  const userAccount = await userRepository.findByPrimaryMobileWithRole(primaryMobile);
  if (!userAccount) return; // new user — allow
  const roleCode = userAccount.roleId?.roleCode ?? null;
  const blocked = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF, ROLES.SHOP_OWNER];
  if (blocked.includes(roleCode))
    throw Object.assign(new Error(MESSAGES.LEND_ROLE_FORBIDDEN), { statusCode: 403 });
};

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
  } else if (!customer.name || !customer.aadhaarNumber) {
    // Update minimal customer created by credit score OTP with real details
    customer = await customerRepo.updateById(customer._id, { name, aadhaarNumber, addresses });
  }

  return customer;
};

// ── Auto-create USER account for customer if not exists ──────────────────────

const _ensureUserAccount = async (customer, createdBy) => {
  const primaryMobile = customer.getPrimaryMobile();
  if (!primaryMobile || !customer.name) return;

  let userAccount = await userRepository.findByPrimaryMobile(primaryMobile);

  if (!userAccount) {
    const userRole = await roleRepository.findByCode(ROLES.USER);
    if (!userRole) return;
    userAccount = await userRepository.create({
      name: customer.name,
      aadhaarNumber: customer.aadhaarNumber || null,
      mobileNumbers: customer.mobileNumbers,
      addresses: customer.addresses || [],
      password: AUTH.DEFAULT_PASSWORD,
      roleId: userRole._id,
      createdBy: createdBy || null,
      isFirst: true,
    });
  }

  // Single write: link userId only if not already set
  if (!customer.userId) {
    await customerRepo.linkUserId(customer._id, userAccount._id);
  }
};

// ── Step 1: send OTP to customer primary mobile ───────────────────────────────

const requestOtp = async (primaryMobile, lendData, userId, shopId, customerData = {}) => {
  await _assertCustomerMobileRole(primaryMobile);
  let customer = await customerRepo.findByPrimaryMobile(primaryMobile);
  let isNewCustomer = false;

  const otp = _generateOtp();
  const expiresAt = new Date(Date.now() + LEND_OTP_EXPIRY_MINUTES * 60 * 1000);
  const pendingLendData = { ...lendData, createdBy: userId, shopId: shopId || null };

  if (!customer) {
    const { name, aadhaarNumber, addresses } = customerData;
    if (!name || !aadhaarNumber) {
      const err = new Error(MESSAGES.LEND_CUSTOMER_NEW_REQUIRED);
      err.statusCode = 404;
      throw err;
    }
    // Single write: create customer with otp + pendingLend in one shot
    customer = await customerRepo.create({
      name,
      aadhaarNumber,
      mobileNumbers: [{ number: primaryMobile, isPrimary: true }],
      addresses: addresses || [],
      otp: { code: otp, expiresAt },
      pendingLend: pendingLendData,
    });
    isNewCustomer = true;
  } else {
    // Build extra fields to update if customer was created by credit score (no name/aadhaar)
    const extra = {};
    if (!customer.name || !customer.aadhaarNumber) {
      const { name, aadhaarNumber, addresses } = customerData;
      if (!name || !aadhaarNumber) {
        const err = new Error(MESSAGES.LEND_CUSTOMER_NEW_REQUIRED);
        err.statusCode = 404;
        throw err;
      }
      extra.name = name;
      extra.aadhaarNumber = aadhaarNumber;
      extra.addresses = addresses || [];
    }
    // Single write: otp + pendingLend + optional name/aadhaar together
    customer = await customerRepo.updateOtpAndPendingLend(customer._id, otp, expiresAt, pendingLendData, extra);
  }

  await smsService.sendOtp(primaryMobile, otp);

  return {
    message: MESSAGES.LEND_OTP_SENT,
    mobileNumber: primaryMobile,
    isNewCustomer,
  };
};

// ── Step 2: verify OTP + create lend ─────────────────────────────────────────

const verifyOtpAndCreate = async (primaryMobile, otp, requestingUserId) => {
  await _assertCustomerMobileRole(primaryMobile);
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
    const err = new Error(MESSAGES.LEND_NO_PENDING);
    err.statusCode = 400;
    throw err;
  }

  // Single write: setVerified + clearPendingLend together
  await customerRepo.setVerifiedAndClearPending(customer._id);

  const { lendAmount, endDate, remarks, hasGst, gstInvoiceNumber, gstBillFile, createdBy, shopId } = pending;
  const effectiveCreatedBy = requestingUserId || createdBy;

  const lend = await lendRepo.create({
    customerId: customer._id,
    createdBy: effectiveCreatedBy,
    shopId: shopId || null,
    lendAmount,
    endDate,
    remarks: remarks || null,
    hasGst: hasGst === true,
    gstInvoiceNumber: hasGst === true ? (gstInvoiceNumber || null) : null,
    gstBillFile: hasGst === true ? (gstBillFile || null) : null,
    confirmed: true,
  });

  auditLogService.log({ userId: effectiveCreatedBy, action: 'create', module: 'lend', newData: lend.toObject(), ipAddress: null });
  await _ensureUserAccount(customer, effectiveCreatedBy);

  const primaryAddr = customer.addresses?.[0];
  return {
    message: MESSAGES.LEND_INVOICE_GENERATED,
    lend: {
      _id: lend._id,
      lendId: lend.lendId,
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
  const primaryMobile = data.mobileNumbers?.find((m) => m.isPrimary)?.number;
  if (primaryMobile) await _assertCustomerMobileRole(primaryMobile);
  const { name, aadhaarNumber, mobileNumbers, addresses, lendAmount, endDate, remarks, hasGst, gstInvoiceNumber, gstBillFile, confirmed } = data;

  if (confirmed !== true) {
    const err = new Error(MESSAGES.LEND_CONFIRM_REQUIRED);
    err.statusCode = 400;
    throw err;
  }

  const customer = await _findOrCreateCustomer(name, aadhaarNumber, mobileNumbers, addresses);

  // Prevent duplicate lend: same customer + amount + endDate + createdBy within 10 seconds
  const tenSecondsAgo = new Date(Date.now() - 10000);
  const existing = await lendRepo.findOne({
    customerId: customer._id,
    createdBy: userId,
    lendAmount,
    endDate: new Date(endDate),
    createdAt: { $gte: tenSecondsAgo },
  });
  if (existing) return existing;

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
  await _ensureUserAccount(customer, userId);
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

const getAll = async (user, query = {}) => {
  const { SHOP_OWNER, ADMIN, STAFF } = ROLES;
  const roleCode = user.roleId?.roleCode;

  if (roleCode === ROLES.SUPER_ADMIN) return lendRepo.findAll({}, query);

  if (roleCode === SHOP_OWNER) return lendRepo.findAll({ createdBy: user._id }, query);

  if (roleCode === ADMIN || roleCode === STAFF) {
    const shopIds = await _collectShopIds(user._id, roleCode);
    return lendRepo.findAll({ shopId: { $in: shopIds } }, query);
  }

  // USER role — see only their own lends via customerId matched by primary mobile
  const primaryMobile = user.mobileNumbers?.find((m) => m.isPrimary)?.number
    ?? user.mobileNumbers?.[0]?.number;
  if (!primaryMobile) return lendRepo.findAll({ customerId: null }, query);
  const customer = await customerRepo.findByPrimaryMobile(primaryMobile);
  if (!customer) return lendRepo.findAll({ customerId: null }, query);
  return lendRepo.findAll({ customerId: customer._id }, query);
};

// ── DELETE /lends/:id ─────────────────────────────────────────────────────────

const remove = async (id, user) => {
  const lend = await lendRepo.findById(id);
  if (!lend) {
    const err = new Error(MESSAGES.LEND_NOT_FOUND);
    err.statusCode = 404;
    throw err;
  }
  const roleCode = user.roleId?.roleCode;
  if (roleCode !== ROLES.SUPER_ADMIN && roleCode !== ROLES.ADMIN && roleCode !== ROLES.STAFF) {
    throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
  }
  return lendRepo.softDeleteById(id);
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

  if (roleCode === ROLES.USER) {
    const primaryMobile = user.mobileNumbers?.find((m) => m.isPrimary)?.number
      ?? user.mobileNumbers?.[0]?.number;
    const customer = primaryMobile ? await customerRepo.findByPrimaryMobile(primaryMobile) : null;
    if (!customer || lend.customerId?._id?.toString() !== customer._id.toString()) {
      const err = new Error(MESSAGES.ACCESS_DENIED);
      err.statusCode = 403;
      throw err;
    }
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
  const closed  = allLends.filter((l) => l.status === 'closed').length;
  const overdue = allLends.filter((l) => l.status === 'overdue').length;

  const { BASE_SCORE, COMPLETED_BONUS, OVERDUE_PENALTY } = CREDIT_SCORE;
  const creditScore = totalLend === 0
    ? BASE_SCORE
    : Math.min(100, Math.max(0, BASE_SCORE + closed * COMPLETED_BONUS - overdue * OVERDUE_PENALTY));
  const { label: scoreLabel } = CREDIT_SCORE.SCORE_LABELS.find(
    (r) => creditScore >= r.min && creditScore <= r.max
  ) || { label: 'Very Poor' };

  const closedLends  = allLends.filter((l) => l.status === 'closed');
  const overdueLends = allLends.filter((l) => l.status === 'overdue');

  const buildBreakdown = (lendSet) =>
    CREDIT_SCORE.LEND_BREAKDOWN_RANGES.map(({ label, min, max }) => ({
      label,
      count: lendSet.filter((l) => l.lendAmount >= min && l.lendAmount <= max).length,
    }));

  const lendBreakdown = {};
  if (filters.totalLend) lendBreakdown.totalLend = buildBreakdown(allLends);
  if (filters.closed)    lendBreakdown.closed    = buildBreakdown(closedLends);
  if (filters.overdue)   lendBreakdown.overdue   = buildBreakdown(overdueLends);
  if (!filters.totalLend && !filters.closed && !filters.overdue)
    lendBreakdown.totalLend = buildBreakdown(allLends);

  let filteredLends = null;
  if (filters.totalLend || filters.closed || filters.overdue) {
    const statusFilter = [];
    if (filters.closed)  statusFilter.push('closed');
    if (filters.overdue) statusFilter.push('overdue');

    if (filters.totalLend) {
      const { docs } = await lendRepo.findAll({ customerId: customer._id });
      filteredLends = docs;
    } else {
      const { docs } = await lendRepo.findAll({ customerId: customer._id, status: { $in: statusFilter } });
      filteredLends = docs;
    }
  }

  const response = {
    mobileNumber: primaryMobile,
    customer: { name: customer.name, aadhaarNumber: customer.aadhaarNumber },
    creditScore,
    scoreLabel,
    totalLend,
    closed,
    overdue,
    lendBreakdown,
  };

  if (filteredLends !== null) response.lends = filteredLends;

  return response;
};

// ── GET /lends/customer/:mobile ──────────────────────────────────────────────

const getByCustomerMobile = async (mobile) => {
  const customer = await customerRepo.findByPrimaryMobile(mobile);
  if (!customer) {
    const err = new Error(MESSAGES.CUSTOMER_NOT_FOUND);
    err.statusCode = 404;
    throw err;
  }

  const lends = await lendRepo.findByCustomerId(customer._id);

  return {
    customer: {
      name: customer.name,
      aadhaarNumber: customer.aadhaarNumber,
      mobileNumbers: customer.mobileNumbers,
      addresses: customer.addresses,
    },
    lends: lends.map((l) => ({
      _id: l._id,
      lendAmount: l.lendAmount,
      endDate: l.endDate,
      status: l.status,
      remarks: l.remarks,
      hasGst: l.hasGst,
      gstInvoiceNumber: l.gstInvoiceNumber,
      gstBillFile: l.gstBillFile,
      createdAt: l.createdAt,
    })),
  };
};

// ── Payment helpers ───────────────────────────────────────────────────────────

const _activePaid = (payments) =>
  payments.filter((p) => !p.isDeleted).reduce((s, p) => s + p.amount, 0);

// ── POST /lends/:id/payments/request-otp ────────────────────────────────────────

const requestPaymentOtp = async (lendId, data, userId) => {
  const lend = await lendRepo.findById(lendId);
  if (!lend) throw Object.assign(new Error(MESSAGES.LEND_NOT_FOUND), { statusCode: 404 });
  if (lend.status === 'closed')
    throw Object.assign(new Error(MESSAGES.LEND_ALREADY_CLOSED), { statusCode: 400 });
  if (!data.amount || data.amount <= 0)
    throw Object.assign(new Error(MESSAGES.PAYMENT_INVALID_AMOUNT), { statusCode: 400 });

  const balance = lend.lendAmount - _activePaid(lend.payments);
  if (data.amount > balance)
    throw Object.assign(new Error(MESSAGES.PAYMENT_EXCEEDS_BALANCE), { statusCode: 400 });

  const customer = await customerRepo.findById(lend.customerId?._id ?? lend.customerId);
  if (!customer) throw Object.assign(new Error(MESSAGES.CUSTOMER_NOT_FOUND), { statusCode: 404 });

  const primaryMobile = customer.getPrimaryMobile();
  if (!primaryMobile) throw Object.assign(new Error('Customer has no mobile number'), { statusCode: 400 });

  const otp = _generateOtp();
  const expiresAt = new Date(Date.now() + LEND_OTP_EXPIRY_MINUTES * 60 * 1000);

  await customerRepo.updateOtpAndPendingPayment(customer._id, otp, expiresAt, {
    lendId,
    amount:  data.amount,
    remarks: data.remarks || null,
    paidAt:  data.paidAt  || null,
  });

  await smsService.sendOtp(primaryMobile, otp);
  auditLogService.log({ userId, action: 'create', module: 'lend', newData: { lendId, event: 'payment_otp_request', amount: data.amount } });
  return { message: MESSAGES.LEND_OTP_SENT, mobileNumber: primaryMobile, amount: data.amount };
};

// ── POST /lends/:id/payments/verify-otp ─────────────────────────────────────────

const verifyPaymentOtp = async (lendId, otp, userId) => {
  const lend = await lendRepo.findById(lendId);
  if (!lend) throw Object.assign(new Error(MESSAGES.LEND_NOT_FOUND), { statusCode: 404 });
  if (lend.status === 'closed')
    throw Object.assign(new Error(MESSAGES.LEND_ALREADY_CLOSED), { statusCode: 400 });

  const customer = await customerRepo.findById(lend.customerId?._id ?? lend.customerId);
  if (!customer) throw Object.assign(new Error(MESSAGES.CUSTOMER_NOT_FOUND), { statusCode: 404 });

  const isStaticBypass = ['development', 'test'].includes(process.env.NODE_ENV) && otp === AUTH.STATIC_OTP;
  if (!isStaticBypass) {
    if (!customer.otp?.code)
      throw Object.assign(new Error(MESSAGES.INVALID_OTP), { statusCode: 400 });
    if (new Date() > new Date(customer.otp.expiresAt))
      throw Object.assign(new Error(MESSAGES.OTP_EXPIRED), { statusCode: 400 });
    if (customer.otp.code !== otp)
      throw Object.assign(new Error(MESSAGES.INVALID_OTP), { statusCode: 400 });
  }

  const pending = customer.pendingPayment;
  if (!pending?.amount || pending.amount <= 0)
    throw Object.assign(new Error(MESSAGES.PAYMENT_NO_PENDING), { statusCode: 400 });

  if (pending.lendId?.toString() !== lendId.toString())
    throw Object.assign(new Error(MESSAGES.PAYMENT_NO_PENDING), { statusCode: 400 });

  const balance = lend.lendAmount - _activePaid(lend.payments);
  if (pending.amount > balance)
    throw Object.assign(new Error(MESSAGES.PAYMENT_EXCEEDS_BALANCE), { statusCode: 400 });

  await customerRepo.clearPendingPayment(customer._id);

  await lendRepo.addPayment(lendId, {
    amount:  pending.amount,
    remarks: pending.remarks || null,
    paidAt:  pending.paidAt  || new Date(),
    paidBy:  userId,
  });
  await lendRepo.syncStatus(lendId);
  auditLogService.log({ userId, action: 'create', module: 'lend', newData: { lendId, payment: pending } });
  return lendRepo.findById(lendId);
};

// ── POST /lends/:id/payments (direct — no OTP) ───────────────────────────────────────

const addPayment = async (lendId, data, userId) => {
  const lend = await lendRepo.findById(lendId);
  if (!lend) throw Object.assign(new Error(MESSAGES.LEND_NOT_FOUND), { statusCode: 404 });
  if (lend.status === 'closed')
    throw Object.assign(new Error(MESSAGES.LEND_ALREADY_CLOSED), { statusCode: 400 });
  if (!data.amount || data.amount <= 0)
    throw Object.assign(new Error(MESSAGES.PAYMENT_INVALID_AMOUNT), { statusCode: 400 });

  const balance = lend.lendAmount - _activePaid(lend.payments);
  if (data.amount > balance)
    throw Object.assign(new Error(MESSAGES.PAYMENT_EXCEEDS_BALANCE), { statusCode: 400 });

  await lendRepo.addPayment(lendId, {
    amount:  data.amount,
    remarks: data.remarks || null,
    paidAt:  data.paidAt  || new Date(),
    paidBy:  userId,
  });
  await lendRepo.syncStatus(lendId);
  auditLogService.log({ userId, action: 'create', module: 'lend', newData: { lendId, payment: data } });
  return lendRepo.findById(lendId);
};

// ── PUT /lends/:id/payments/:paymentId ────────────────────────────────────────

const updatePayment = async (lendId, paymentId, data, userId) => {
  const lend = await lendRepo.findById(lendId);
  if (!lend) throw Object.assign(new Error(MESSAGES.LEND_NOT_FOUND), { statusCode: 404 });
  if (lend.status === 'closed')
    throw Object.assign(new Error(MESSAGES.LEND_ALREADY_CLOSED), { statusCode: 400 });

  const payment = lend.payments.find((p) => p._id.toString() === paymentId && !p.isDeleted);
  if (!payment) throw Object.assign(new Error(MESSAGES.PAYMENT_NOT_FOUND), { statusCode: 404 });

  if (!data.amount || data.amount <= 0)
    throw Object.assign(new Error(MESSAGES.PAYMENT_INVALID_AMOUNT), { statusCode: 400 });

  const totalPaidExcluding = lend.payments
    .filter((p) => !p.isDeleted && p._id.toString() !== paymentId)
    .reduce((s, p) => s + p.amount, 0);
  if (data.amount > lend.lendAmount - totalPaidExcluding)
    throw Object.assign(new Error(MESSAGES.PAYMENT_EXCEEDS_BALANCE), { statusCode: 400 });

  await lendRepo.updatePayment(lendId, paymentId, {
    amount:  data.amount,
    remarks: data.remarks ?? payment.remarks,
    paidAt:  data.paidAt  ?? payment.paidAt,
    paidBy:  userId,
  });
  await lendRepo.syncStatus(lendId);
  auditLogService.log({ userId, action: 'update', module: 'lend', newData: { lendId, paymentId, update: data } });
  return lendRepo.findById(lendId);
};

// ── DELETE /lends/:id/payments/:paymentId ─────────────────────────────────────

const deletePayment = async (lendId, paymentId, userId) => {
  const lend = await lendRepo.findById(lendId);
  if (!lend) throw Object.assign(new Error(MESSAGES.LEND_NOT_FOUND), { statusCode: 404 });

  const payment = lend.payments.find((p) => p._id.toString() === paymentId && !p.isDeleted);
  if (!payment) throw Object.assign(new Error(MESSAGES.PAYMENT_NOT_FOUND), { statusCode: 404 });

  await lendRepo.softDeletePayment(lendId, paymentId, userId);
  await lendRepo.syncStatus(lendId);
  auditLogService.log({ userId, action: 'delete', module: 'lend', newData: { lendId, paymentId } });
  return lendRepo.findById(lendId);
};

module.exports = { create, requestOtp, verifyOtpAndCreate, getAll, getById, remove, getSummary, getByCustomerMobile, requestPaymentOtp, verifyPaymentOtp, addPayment, updatePayment, deletePayment };
