const request = require('supertest');
const app = require('../app');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));

const mockCustomer = {
  _id: '64f1a2b3c4d5e6f7a8b9c0e1',
  mobileNumber: '+919876543210',
  otp: { code: '1234', expiresAt: null },
  isVerified: false,
};

jest.mock('../src/repositories/customer.repository', () => ({
  findByMobile: jest.fn(),
  create: jest.fn(),
  updateOtp: jest.fn(),
  setVerified: jest.fn(),
}));

jest.mock('../src/repositories/lend.repository', () => ({
  findByCustomerId: jest.fn(),
}));

const customerRepo = require('../src/repositories/customer.repository');
const lendRepo     = require('../src/repositories/lend.repository');

describe('Credit Score', () => {
  beforeEach(() => jest.clearAllMocks());

  // ─── POST /credit-score/request-otp ──────────────────────────────────────────

  describe('POST /api/v1/credit-score/request-otp', () => {
    it('should return 200 for existing customer', async () => {
      customerRepo.findByMobile.mockResolvedValue(mockCustomer);
      customerRepo.updateOtp.mockResolvedValue(mockCustomer);

      const res = await request(app)
        .post('/api/v1/credit-score/request-otp')
        .send({ mobileNumber: '+919876543210' });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toBe('OTP sent successfully');
      expect(res.body.data.mobileNumber).toBe('+919876543210');
    });

    it('should return 200 and create new customer if not found', async () => {
      customerRepo.findByMobile.mockResolvedValue(null);
      customerRepo.create.mockResolvedValue(mockCustomer);
      customerRepo.updateOtp.mockResolvedValue(mockCustomer);

      const res = await request(app)
        .post('/api/v1/credit-score/request-otp')
        .send({ mobileNumber: '+919876543210' });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(customerRepo.create).toHaveBeenCalledWith({ mobileNumber: '+919876543210' });
    });

    it('should return 400 if mobileNumber is missing', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/request-otp')
        .send({});

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if mobileNumber is invalid', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/request-otp')
        .send({ mobileNumber: 'not-a-number' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // ─── POST /credit-score/verify-otp ───────────────────────────────────────────

  describe('POST /api/v1/credit-score/verify-otp', () => {
    it('should return 200 with score 100 for new customer (no lends)', async () => {
      customerRepo.findByMobile.mockResolvedValue(mockCustomer);
      customerRepo.setVerified.mockResolvedValue(mockCustomer);
      lendRepo.findByCustomerId.mockResolvedValue([]);

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '+919876543210', otp: '1234' });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.creditScore).toBe(100);
      expect(res.body.data.totalLend).toBe(0);
      expect(res.body.data.overdue).toBe(0);
      expect(res.body.data.scoreLabel).toBe('Excellent');
      expect(res.body.data.lendBreakdown).toHaveLength(3);
    });

    it('should return 200 with reduced score for overdue lends', async () => {
      customerRepo.findByMobile.mockResolvedValue(mockCustomer);
      customerRepo.setVerified.mockResolvedValue(mockCustomer);
      lendRepo.findByCustomerId.mockResolvedValue([
        { status: 'overdue', lendAmount: 5000 },
        { status: 'overdue', lendAmount: 5000 },
        { status: 'overdue', lendAmount: 5000 },
        { status: 'completed', lendAmount: 20000 },
      ]);

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '+919876543210', otp: '1234' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.creditScore).toBe(70);
      expect(res.body.data.scoreLabel).toBe('Good');
      expect(res.body.data.totalLend).toBe(4);
      expect(res.body.data.overdue).toBe(3);
      expect(res.body.data.completed).toBe(1);
    });

    it('should return 200 with score 0 when 10 or more overdue lends', async () => {
      customerRepo.findByMobile.mockResolvedValue(mockCustomer);
      customerRepo.setVerified.mockResolvedValue(mockCustomer);
      lendRepo.findByCustomerId.mockResolvedValue(
        Array(10).fill({ status: 'overdue', lendAmount: 5000 })
      );

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '+919876543210', otp: '1234' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.creditScore).toBe(0);
      expect(res.body.data.scoreLabel).toBe('Very Poor');
    });

    it('should return 200 with correct lend breakdown counts', async () => {
      customerRepo.findByMobile.mockResolvedValue(mockCustomer);
      customerRepo.setVerified.mockResolvedValue(mockCustomer);
      lendRepo.findByCustomerId.mockResolvedValue([
        { status: 'pending',   lendAmount: 5000  },
        { status: 'pending',   lendAmount: 25000 },
        { status: 'completed', lendAmount: 75000 },
      ]);

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '+919876543210', otp: '1234' });

      expect(res.statusCode).toBe(200);
      const breakdown = res.body.data.lendBreakdown;
      expect(breakdown[0].label).toBe('Less than ₹10,000');
      expect(breakdown[0].count).toBe(1);
      expect(breakdown[1].label).toBe('₹10,000 – ₹50,000');
      expect(breakdown[1].count).toBe(1);
      expect(breakdown[2].label).toBe('Greater than ₹50,000');
      expect(breakdown[2].count).toBe(1);
    });

    it('should return 400 for wrong OTP', async () => {
      customerRepo.findByMobile.mockResolvedValue({
        ...mockCustomer,
        otp: { code: '1234', expiresAt: null },
      });

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '+919876543210', otp: '0000' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 404 if customer not found', async () => {
      customerRepo.findByMobile.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '+919999999999', otp: '1234' });

      expect(res.statusCode).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if mobileNumber is missing', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ otp: '1234' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if otp is missing', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '+919876543210' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if otp is not 4 digits', async () => {
      const res = await request(app)
        .post('/api/v1/credit-score/verify-otp')
        .send({ mobileNumber: '+919876543210', otp: '12' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
