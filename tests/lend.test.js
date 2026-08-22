const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));
jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));
jest.mock('../src/services/sms.service', () => ({
  sendOtp: jest.fn().mockResolvedValue(true),
}));

// ── Mock repos ────────────────────────────────────────────────────────────────

jest.mock('../src/repositories/lend.repository', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  findByCustomerId: jest.fn(),
  findSummaryByCustomerId: jest.fn(),
}));

jest.mock('../src/repositories/customer.repository', () => ({
  findByPrimaryMobile: jest.fn(),
  findByAadhaar: jest.fn(),
  create: jest.fn(),
  updateOtp: jest.fn(),
  updatePendingLend: jest.fn(),
  setVerified: jest.fn(),
  clearPendingLend: jest.fn(),
}));

jest.mock('../src/repositories/user.repository', () => ({
  findById: jest.fn(),
  findByPrimaryMobile: jest.fn(),
  findUserIdsByCreatorAndRole: jest.fn(),
  create: jest.fn(),
}));

jest.mock('../src/repositories/role.repository', () => ({
  findByCode: jest.fn().mockResolvedValue(null),
}));

jest.mock('../src/repositories/userShop.repository', () => ({
  findShopIdsByUserId: jest.fn(),
}));

const lendRepo     = require('../src/repositories/lend.repository');
const customerRepo = require('../src/repositories/customer.repository');
const userRepo     = require('../src/repositories/user.repository');
const userShopRepo = require('../src/repositories/userShop.repository');

// ── Shared mock data ──────────────────────────────────────────────────────────

const SUPER_ADMIN_ID = '64f000000000000000000001';
const ADMIN_ID       = '64f000000000000000000002';
const STAFF_ID       = '64f000000000000000000003';
const SHOP_OWNER_ID  = '64f000000000000000000004';
const SHOP_ID        = '64f000000000000000000010';
const SHOP_ID_2      = '64f000000000000000000011';
const LEND_ID        = '64f000000000000000000030';
const CUSTOMER_ID    = '64f000000000000000000040';

const makeRole = (roleCode) => ({
  _id: '64f000000000000000000020',
  roleCode,
  roleName: roleCode,
  isActive: true,
  permissions: [
    { permissionCode: 'lend.create' },
    { permissionCode: 'lend.read' },
    { permissionCode: 'lend.update' },
    { permissionCode: 'lend.delete' },
    { permissionCode: 'credit_score.read' },
  ],
});

const makeUser = (id, roleCode) => ({
  _id: id,
  name: 'Test User',
  mobileNumbers: [{ number: '9999999999', isPrimary: true }],
  isActive: true,
  roleId: makeRole(roleCode),
  toSafeObject() { return { _id: this._id, role: { roleCode } }; },
});

const makeCustomer = (extra = {}) => ({
  _id: CUSTOMER_ID,
  name: 'Murugan Paints',
  aadhaarNumber: '123456789012',
  mobileNumbers: [{ number: '8888888888', isPrimary: true }],
  addresses: [{ address: '12 Main St', city: 'Chennai', pincode: '600001', state: 'TN' }],
  otp: { code: '1234', expiresAt: new Date(Date.now() + 5 * 60 * 1000) },
  pendingLend: { lendAmount: 15000, endDate: new Date('2099-12-31'), createdBy: SHOP_OWNER_ID, shopId: SHOP_ID },
  getPrimaryMobile() { return '8888888888'; },
  toSafeObject() { return this; },
  ...extra,
});

const makeLend = (extra = {}) => ({
  _id: LEND_ID,
  customerId: { _id: CUSTOMER_ID, name: 'Murugan Paints', aadhaarNumber: '123456789012', mobileNumbers: [{ number: '8888888888', isPrimary: true }] },
  createdBy: { _id: SHOP_OWNER_ID, name: 'Shop Owner' },
  shopId: { _id: SHOP_ID },
  lendAmount: 15000,
  endDate: new Date('2099-12-31'),
  status: 'pending',
  confirmed: true,
  toObject() { return { ...this }; },
  ...extra,
});

const getToken = (userId, roleCode) =>
  jwt.sign({ sub: userId, roleCode }, process.env.JWT_SECRET || 'test_secret');

const auth = (userId, roleCode) => ({ Authorization: `Bearer ${getToken(userId, roleCode)}` });

const validDirectBody = {
  name: 'Murugan Paints',
  aadhaarNumber: '123456789012',
  mobileNumbers: [{ number: '8888888888', isPrimary: true }],
  addresses: [{ address: '12 Main St', city: 'Chennai', pincode: '600001', state: 'TN' }],
  lendAmount: 15000,
  endDate: '2099-12-31',
  confirmed: true,
};

// ── POST /lends (direct) ──────────────────────────────────────────────────────

describe('POST /api/v1/lends', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userShopRepo.findShopIdsByUserId.mockResolvedValue([SHOP_ID]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);
  });

  it('201 — SHOP_OWNER creates lend', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(makeCustomer());
    customerRepo.findByAadhaar.mockResolvedValue(null);
    lendRepo.create.mockResolvedValue(makeLend());

    const res = await request(app)
      .post('/api/v1/lends')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send(validDirectBody);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.message).toBe('Lend created successfully');
  });

  it('201 — creates new customer if not found', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(null);
    customerRepo.findByAadhaar.mockResolvedValue(null);
    customerRepo.create.mockResolvedValue(makeCustomer());
    lendRepo.create.mockResolvedValue(makeLend());

    const res = await request(app)
      .post('/api/v1/lends')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send(validDirectBody);

    expect(res.statusCode).toBe(201);
    expect(customerRepo.create).toHaveBeenCalled();
  });

  it('400 — confirmed=false rejected', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));

    const res = await request(app)
      .post('/api/v1/lends')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send({ ...validDirectBody, confirmed: false });

    expect(res.statusCode).toBe(400);
  });

  it('409 — aadhaar linked to different phone', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(makeCustomer({ _id: CUSTOMER_ID }));
    customerRepo.findByAadhaar.mockResolvedValue(makeCustomer({ _id: '64faaa000000000000000099' }));

    const res = await request(app)
      .post('/api/v1/lends')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send(validDirectBody);

    expect(res.statusCode).toBe(409);
  });

  it('401 — no token', async () => {
    const res = await request(app).post('/api/v1/lends').send(validDirectBody);
    expect(res.statusCode).toBe(401);
  });

  it('400 — missing required fields', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));

    const res = await request(app)
      .post('/api/v1/lends')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send({});

    expect(res.statusCode).toBe(400);
  });
});

// ── GET /lends — hierarchy scope ──────────────────────────────────────────────

describe('GET /api/v1/lends — hierarchy scope', () => {
  beforeEach(() => jest.clearAllMocks());

  it('200 — SUPER_ADMIN gets all lends (no filter)', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN'));
    lendRepo.findAll.mockResolvedValue([makeLend(), makeLend()]);

    const res = await request(app)
      .get('/api/v1/lends')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.lends).toHaveLength(2);
    expect(lendRepo.findAll).toHaveBeenCalledWith({});
  });

  it('200 — SHOP_OWNER gets only their own lends', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    lendRepo.findAll.mockResolvedValue([makeLend()]);

    const res = await request(app)
      .get('/api/v1/lends')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'));

    expect(res.statusCode).toBe(200);
    const callArg = lendRepo.findAll.mock.calls[0][0];
    expect(callArg.createdBy.toString()).toBe(SHOP_OWNER_ID);
  });

  it('200 — ADMIN gets lends from own shops + staff-created shops', async () => {
    userRepo.findById.mockResolvedValue(makeUser(ADMIN_ID, 'ADMIN'));
    userShopRepo.findShopIdsByUserId
      .mockResolvedValueOnce([SHOP_ID])           // admin's own shops
      .mockResolvedValueOnce([SHOP_ID_2]);         // staff's shops
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([STAFF_ID]);
    lendRepo.findAll.mockResolvedValue([makeLend(), makeLend()]);

    const res = await request(app)
      .get('/api/v1/lends')
      .set(auth(ADMIN_ID, 'ADMIN'));

    expect(res.statusCode).toBe(200);
    const callArg = lendRepo.findAll.mock.calls[0][0];
    expect(callArg.shopId.$in).toContain(SHOP_ID.toString());
    expect(callArg.shopId.$in).toContain(SHOP_ID_2.toString());
  });

  it('200 — STAFF gets lends from own shops + shop_owner-created shops', async () => {
    userRepo.findById.mockResolvedValue(makeUser(STAFF_ID, 'STAFF'));
    userShopRepo.findShopIdsByUserId
      .mockResolvedValueOnce([SHOP_ID])            // staff's own shops
      .mockResolvedValueOnce([SHOP_ID_2]);          // shop_owner's shops
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([SHOP_OWNER_ID]);
    lendRepo.findAll.mockResolvedValue([makeLend()]);

    const res = await request(app)
      .get('/api/v1/lends')
      .set(auth(STAFF_ID, 'STAFF'));

    expect(res.statusCode).toBe(200);
    const callArg = lendRepo.findAll.mock.calls[0][0];
    expect(callArg.shopId.$in).toContain(SHOP_ID.toString());
    expect(callArg.shopId.$in).toContain(SHOP_ID_2.toString());
  });

  it('200 — empty array when no lends', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN'));
    lendRepo.findAll.mockResolvedValue([]);

    const res = await request(app)
      .get('/api/v1/lends')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.lends).toHaveLength(0);
  });

  it('401 — no token', async () => {
    const res = await request(app).get('/api/v1/lends');
    expect(res.statusCode).toBe(401);
  });
});

// ── GET /lends/:id ────────────────────────────────────────────────────────────

describe('GET /api/v1/lends/:id', () => {
  beforeEach(() => jest.clearAllMocks());

  it('200 — SUPER_ADMIN gets any lend', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN'));
    lendRepo.findById.mockResolvedValue(makeLend());

    const res = await request(app)
      .get(`/api/v1/lends/${LEND_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.lend._id).toBe(LEND_ID);
  });

  it('200 — SHOP_OWNER gets their own lend', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    lendRepo.findById.mockResolvedValue(makeLend({ createdBy: { _id: SHOP_OWNER_ID } }));

    const res = await request(app)
      .get(`/api/v1/lends/${LEND_ID}`)
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'));

    expect(res.statusCode).toBe(200);
  });

  it('403 — SHOP_OWNER cannot access another owner\'s lend', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    lendRepo.findById.mockResolvedValue(makeLend({ createdBy: { _id: '64faaa000000000000000099' } }));

    const res = await request(app)
      .get(`/api/v1/lends/${LEND_ID}`)
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'));

    expect(res.statusCode).toBe(403);
  });

  it('200 — ADMIN gets lend from their shop scope', async () => {
    userRepo.findById.mockResolvedValue(makeUser(ADMIN_ID, 'ADMIN'));
    lendRepo.findById.mockResolvedValue(makeLend({ shopId: { _id: SHOP_ID } }));
    userShopRepo.findShopIdsByUserId.mockResolvedValueOnce([SHOP_ID]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);

    const res = await request(app)
      .get(`/api/v1/lends/${LEND_ID}`)
      .set(auth(ADMIN_ID, 'ADMIN'));

    expect(res.statusCode).toBe(200);
  });

  it('403 — ADMIN cannot access lend outside their shop scope', async () => {
    userRepo.findById.mockResolvedValue(makeUser(ADMIN_ID, 'ADMIN'));
    lendRepo.findById.mockResolvedValue(makeLend({ shopId: { _id: SHOP_ID_2 } }));
    userShopRepo.findShopIdsByUserId.mockResolvedValueOnce([SHOP_ID]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);

    const res = await request(app)
      .get(`/api/v1/lends/${LEND_ID}`)
      .set(auth(ADMIN_ID, 'ADMIN'));

    expect(res.statusCode).toBe(403);
  });

  it('404 — lend not found', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN'));
    lendRepo.findById.mockResolvedValue(null);

    const res = await request(app)
      .get(`/api/v1/lends/${LEND_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(404);
  });

  it('400 — invalid mongo id', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    const res = await request(app)
      .get('/api/v1/lends/not-valid-id')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(400);
  });

  it('401 — no token', async () => {
    const res = await request(app).get(`/api/v1/lends/${LEND_ID}`);
    expect(res.statusCode).toBe(401);
  });
});

// ── POST /lends/request-otp ───────────────────────────────────────────────────

describe('POST /api/v1/lends/request-otp', () => {
  beforeEach(() => jest.clearAllMocks());

  it('200 — sends OTP to existing customer', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(makeCustomer());
    customerRepo.updateOtp.mockResolvedValue(true);

    const res = await request(app)
      .post('/api/v1/lends/request-otp')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send({ primaryMobile: '8888888888', lendData: { lendAmount: 5000, endDate: '2099-12-31' } });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isNewCustomer).toBe(false);
  });

  it('200 — auto-creates new customer when name+aadhaar provided', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(null);
    customerRepo.create.mockResolvedValue(makeCustomer());
    customerRepo.updateOtp.mockResolvedValue(true);

    const res = await request(app)
      .post('/api/v1/lends/request-otp')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send({
        primaryMobile: '8888888888',
        name: 'New Customer',
        aadhaarNumber: '123456789012',
        lendData: { lendAmount: 5000, endDate: '2099-12-31' },
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.isNewCustomer).toBe(true);
    expect(customerRepo.create).toHaveBeenCalled();
  });

  it('404 — customer not found and no name/aadhaar provided', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/lends/request-otp')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send({ primaryMobile: '8888888888', lendData: { lendAmount: 5000, endDate: '2099-12-31' } });

    expect(res.statusCode).toBe(404);
  });

  it('401 — no token', async () => {
    const res = await request(app).post('/api/v1/lends/request-otp').send({ primaryMobile: '8888888888' });
    expect(res.statusCode).toBe(401);
  });
});

// ── POST /lends/verify-otp ────────────────────────────────────────────────────

describe('POST /api/v1/lends/verify-otp', () => {
  beforeEach(() => jest.clearAllMocks());

  const otpBody = {
    primaryMobile: '8888888888',
    otp: '1234',
    lendData: {
      lendAmount: 15000,
      endDate: '2099-12-31',
      hasGst: false,
    },
  };

  it('201 — verifies OTP and creates lend (dev static bypass)', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(makeCustomer());
    customerRepo.setVerified.mockResolvedValue(true);
    lendRepo.create.mockResolvedValue(makeLend());

    const res = await request(app)
      .post('/api/v1/lends/verify-otp')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send(otpBody);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.message).toBe('Invoice Generated!');
  });

  it('404 — customer not found', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/lends/verify-otp')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send(otpBody);

    expect(res.statusCode).toBe(404);
  });

  it('401 — no token', async () => {
    const res = await request(app).post('/api/v1/lends/verify-otp').send(otpBody);
    expect(res.statusCode).toBe(401);
  });
});

// ── POST /lends/summary ───────────────────────────────────────────────────────

describe('POST /api/v1/lends/summary', () => {
  beforeEach(() => jest.clearAllMocks());

  it('200 — returns credit score summary', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(makeCustomer());
    lendRepo.findSummaryByCustomerId.mockResolvedValue([
      { lendAmount: 15000, status: 'completed' },
      { lendAmount: 5000, status: 'overdue' },
    ]);

    const res = await request(app)
      .post('/api/v1/lends/summary')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send({ primaryMobile: '8888888888' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.creditScore).toBe(90);
    expect(res.body.data.totalLend).toBe(2);
    expect(res.body.data.completed).toBe(1);
    expect(res.body.data.overdue).toBe(1);
    expect(res.body.data.scoreLabel).toBe('Excellent');
  });

  it('404 — customer not found', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/lends/summary')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'))
      .send({ primaryMobile: '8888888888' });

    expect(res.statusCode).toBe(404);
  });

  it('401 — no token', async () => {
    const res = await request(app).post('/api/v1/lends/summary').send({ primaryMobile: '8888888888' });
    expect(res.statusCode).toBe(401);
  });
});

// ── GET /lends/customer/:mobile ───────────────────────────────────────────────

describe('GET /api/v1/lends/customer/:mobile', () => {
  beforeEach(() => jest.clearAllMocks());

  it('200 — returns customer profile + slim lend list', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(makeCustomer());
    lendRepo.findByCustomerId.mockResolvedValue([
      { _id: LEND_ID, lendAmount: 15000, endDate: new Date('2099-12-31'), status: 'pending', remarks: null, hasGst: false, gstInvoiceNumber: null, gstBillFile: null, createdAt: new Date() },
    ]);

    const res = await request(app)
      .get('/api/v1/lends/customer/8888888888')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.customer.name).toBe('Murugan Paints');
    expect(res.body.data.lends).toHaveLength(1);
    expect(res.body.data.lends[0].lendAmount).toBe(15000);
  });

  it('404 — customer not found', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));
    customerRepo.findByPrimaryMobile.mockResolvedValue(null);

    const res = await request(app)
      .get('/api/v1/lends/customer/8888888888')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'));

    expect(res.statusCode).toBe(404);
  });

  it('400 — invalid mobile (not 10 digits)', async () => {
    userRepo.findById.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));

    const res = await request(app)
      .get('/api/v1/lends/customer/123')
      .set(auth(SHOP_OWNER_ID, 'SHOP_OWNER'));

    expect(res.statusCode).toBe(400);
  });

  it('401 — no token', async () => {
    const res = await request(app).get('/api/v1/lends/customer/8888888888');
    expect(res.statusCode).toBe(401);
  });
});
