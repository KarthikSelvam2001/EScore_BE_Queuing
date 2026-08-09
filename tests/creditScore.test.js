const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));
jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));

jest.mock('../src/repositories/customer.repository', () => ({
  findByPrimaryMobile: jest.fn(),
  create: jest.fn(),
  updateOtp: jest.fn(),
  setVerified: jest.fn(),
}));

jest.mock('../src/repositories/lend.repository', () => ({
  findByCustomerId: jest.fn(),
}));

jest.mock('../src/repositories/user.repository', () => ({
  findById: jest.fn(),
}));

const customerRepo = require('../src/repositories/customer.repository');
const lendRepo     = require('../src/repositories/lend.repository');
const userRepo     = require('../src/repositories/user.repository');

const USER_ID = '64f000000000000000000001';

const makeUser = () => ({
  _id: USER_ID,
  isActive: true,
  roleId: {
    _id: '64f000000000000000000020',
    roleCode: 'SHOP_OWNER',
    isActive: true,
    permissions: [{ permissionCode: 'credit_score.read' }],
  },
  toSafeObject() { return { _id: this._id }; },
});

const mockCustomer = {
  _id: '64f000000000000000000040',
  name: 'Test Customer',
  aadhaarNumber: '123456789012',
  mobileNumbers: [{ number: '9876543210', isPrimary: true }],
  otp: { code: '1234', expiresAt: null },
  isVerified: false,
};

const getToken = () => jwt.sign({ sub: USER_ID }, process.env.JWT_SECRET || 'test_secret');
const auth = () => ({ Authorization: `Bearer ${getToken()}` });

describe('Credit Score', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findById.mockResolvedValue(makeUser());
  });

  // ── POST /credit-score/request-otp ───────────────────────────────────────────

  describe('POST /api/v1/credit-score/request-otp', () => {
    it('200 — existing customer', async () => {
      customerRepo.findByPrimaryMobile.mockResolvedValue(mockCustomer);
      customerRepo.updateOtp.mockResolvedValue(mockCustomer);

      const res = await request(app)
        .post('/api/v1/credit-score/request-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.message).toBe('OTP sent successfully');
      expect(res.body.data.mobileNumber).toBe('9876543210');
    });

    it('200 — creates new customer if not found', async () => {
      customerRepo.findByPrimaryMobile.mockResolvedValue(null);
      customerRepo.create.mockResolvedValue(mockCustomer);
      customerRepo.updateOtp.mockResolvedValue(mockCustomer);

      const res = await request(app)
        .post('/api/v1/credit-score/request-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210' });

      expect(res.statusCode).toBe(200);
      expect(customerRepo.create).toHaveBeenCalled();
    });

    it('400 — missing mobileNumber', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/request-otp')
        .set(auth())
        .send({});
      expect(res.statusCode).toBe(400);
    });

    it('401 — no token', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/request-otp')
        .send({ mobileNumber: '9876543210' });
      expect(res.statusCode).toBe(401);
    });
  });

  // ── POST /credit-score/verify-otp ────────────────────────────────────────────

  describe('POST /api/v1/credit-score/verify-otp', () => {
    it('200 — score 50 for no lends (base score)', async () => {
      customerRepo.findByPrimaryMobile.mockResolvedValue(mockCustomer);
      customerRepo.setVerified.mockResolvedValue(mockCustomer);
      lendRepo.findByCustomerId.mockResolvedValue([]);

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210', otp: '1234' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.creditScore).toBe(50);
      expect(res.body.data.scoreLabel).toBe('Fair');
      expect(res.body.data.totalLend).toBe(0);
      expect(res.body.data.lendBreakdown).toHaveLength(3);
    });

    it('200 — score formula: 50 + completed*5 - overdue*10', async () => {
      customerRepo.findByPrimaryMobile.mockResolvedValue(mockCustomer);
      customerRepo.setVerified.mockResolvedValue(mockCustomer);
      lendRepo.findByCustomerId.mockResolvedValue([
        { status: 'overdue', lendAmount: 5000 },
        { status: 'overdue', lendAmount: 5000 },
        { status: 'overdue', lendAmount: 5000 },
        { status: 'completed', lendAmount: 25000 },
      ]);

      // score = 50 + 1*5 - 3*10 = 25
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210', otp: '1234' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.creditScore).toBe(25);
      expect(res.body.data.scoreLabel).toBe('Poor');
      expect(res.body.data.overdue).toBe(3);
      expect(res.body.data.completed).toBe(1);
    });

    it('200 — score 0 when overdue drives score below 0', async () => {
      customerRepo.findByPrimaryMobile.mockResolvedValue(mockCustomer);
      customerRepo.setVerified.mockResolvedValue(mockCustomer);
      lendRepo.findByCustomerId.mockResolvedValue(
        Array(10).fill({ status: 'overdue', lendAmount: 5000 })
      );

      // score = 50 - 10*10 = -50 → clamped to 0
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210', otp: '1234' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.creditScore).toBe(0);
      expect(res.body.data.scoreLabel).toBe('Very Poor');
    });

    it('200 — correct lend breakdown labels and counts', async () => {
      customerRepo.findByPrimaryMobile.mockResolvedValue(mockCustomer);
      customerRepo.setVerified.mockResolvedValue(mockCustomer);
      lendRepo.findByCustomerId.mockResolvedValue([
        { status: 'completed', lendAmount: 5000 },   // ₹10,000 and below
        { status: 'completed', lendAmount: 15000 },  // ₹10,001 – ₹20,000
        { status: 'completed', lendAmount: 25000 },  // Above ₹20,000
      ]);

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210', otp: '1234' });

      expect(res.statusCode).toBe(200);
      const breakdown = res.body.data.lendBreakdown;
      expect(breakdown[0].label).toBe('Above ₹20,000');
      expect(breakdown[0].count).toBe(1);
      expect(breakdown[1].label).toBe('₹10,001 – ₹20,000');
      expect(breakdown[1].count).toBe(1);
      expect(breakdown[2].label).toBe('₹10,000 and below');
      expect(breakdown[2].count).toBe(1);
    });

    it('400 — wrong OTP', async () => {
      customerRepo.findByPrimaryMobile.mockResolvedValue(mockCustomer);

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210', otp: '0000' });

      expect(res.statusCode).toBe(400);
    });

    it('404 — customer not found', async () => {
      customerRepo.findByPrimaryMobile.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ mobileNumber: '9999999999', otp: '1234' });

      expect(res.statusCode).toBe(404);
    });

    it('400 — missing mobileNumber', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ otp: '1234' });
      expect(res.statusCode).toBe(400);
    });

    it('400 — missing otp', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210' });
      expect(res.statusCode).toBe(400);
    });

    it('400 — otp not 4 digits', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .set(auth())
        .send({ mobileNumber: '9876543210', otp: '12' });
      expect(res.statusCode).toBe(400);
    });

    it('401 — no token', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '9876543210', otp: '1234' });
      expect(res.statusCode).toBe(401);
    });
  });
});
