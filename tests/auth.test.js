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

jest.mock('../src/repositories/user.repository', () => ({
  findById: jest.fn(),
  findByPrimaryMobile: jest.fn(),
  findByMobileForAuth: jest.fn(),
  findByRefreshToken: jest.fn(),
  create: jest.fn(),
  addRefreshToken: jest.fn(),
  removeRefreshToken: jest.fn(),
  clearAllRefreshTokens: jest.fn(),
  updateOtp: jest.fn(),
  clearOtp: jest.fn(),
  updatePassword: jest.fn(),
  setIsFirst: jest.fn(),
}));

jest.mock('../src/repositories/userShop.repository', () => ({
  findByUserId: jest.fn().mockResolvedValue([]),
}));

const userRepo = require('../src/repositories/user.repository');

const mockUser = {
  _id: '64f000000000000000000001',
  name: 'Test User',
  mobileNumbers: [{ number: '9876543210', isPrimary: true }],
  isActive: true,
  roleId: { _id: '64f000000000000000000020', roleCode: 'SUPER_ADMIN', isActive: true, permissions: [] },
  refreshTokens: [],
  otp: { code: '1234', expiresAt: new Date(Date.now() + 5 * 60 * 1000) },
  comparePassword: jest.fn(),
  toSafeObject() { return { _id: this._id, name: this.name }; },
};

describe('Auth', () => {
  beforeEach(() => jest.clearAllMocks());

  // ── POST /auth/register ───────────────────────────────────────────────────────

  describe('POST /api/v1/auth/register', () => {
    it('201 — successful registration', async () => {
      userRepo.findByPrimaryMobile.mockResolvedValue(null);
      userRepo.create.mockResolvedValue(mockUser);

      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Test User',
        mobileNumbers: [{ number: '9876543210', isPrimary: true }],
        password: 'Test@1234',
        confirmPassword: 'Test@1234',
      });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('400 — missing required fields', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({});
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('400 — passwords do not match', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Test User',
        mobileNumbers: [{ number: '9876543210', isPrimary: true }],
        password: 'Test@1234',
        confirmPassword: 'Different@1234',
      });
      expect(res.statusCode).toBe(400);
    });

    it('409 — mobile already registered', async () => {
      userRepo.findByPrimaryMobile.mockResolvedValue(mockUser);

      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Test User',
        mobileNumbers: [{ number: '9876543210', isPrimary: true }],
        password: 'Test@1234',
        confirmPassword: 'Test@1234',
      });
      expect(res.statusCode).toBe(409);
    });
  });

  // ── POST /auth/login ──────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/login', () => {
    it('400 — empty body', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({});
      expect(res.statusCode).toBe(400);
    });

    it('401 — user not found', async () => {
      userRepo.findByMobileForAuth.mockResolvedValue(null);

      const res = await request(app).post('/api/v1/auth/login').send({
        mobileNumber: '9876543210',
        password: 'Test@1234',
      });
      expect(res.statusCode).toBe(401);
    });

    it('200 — successful login', async () => {
      const user = { ...mockUser, comparePassword: jest.fn().mockResolvedValue(true) };
      userRepo.findByMobileForAuth.mockResolvedValue(user);
      userRepo.addRefreshToken.mockResolvedValue(true);

      const res = await request(app).post('/api/v1/auth/login').send({
        mobileNumber: '9876543210',
        password: 'Test@1234',
      });
      expect(res.statusCode).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.refreshToken).toBeDefined();
    });
  });

  // ── POST /auth/refresh-token ──────────────────────────────────────────────────

  describe('POST /api/v1/auth/refresh-token', () => {
    it('400 — missing refreshToken', async () => {
      const res = await request(app).post('/api/v1/auth/refresh-token').send({});
      expect(res.statusCode).toBe(400);
    });

    it('401 — invalid refreshToken', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh-token')
        .send({ refreshToken: 'invalid' });
      expect(res.statusCode).toBe(401);
    });
  });

  // ── POST /auth/forgot-password ────────────────────────────────────────────────

  describe('POST /api/v1/auth/forgot-password', () => {
    it('400 — missing mobileNumber', async () => {
      const res = await request(app).post('/api/v1/auth/forgot-password').send({});
      expect(res.statusCode).toBe(400);
    });

    it('404 — user not found', async () => {
      userRepo.findByPrimaryMobile.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ mobileNumber: '9876543210' });
      expect(res.statusCode).toBe(404);
    });

    it('200 — OTP sent', async () => {
      userRepo.findByPrimaryMobile.mockResolvedValue(mockUser);
      userRepo.updateOtp.mockResolvedValue(mockUser);

      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ mobileNumber: '9876543210' });
      expect(res.statusCode).toBe(200);
    });
  });

  // ── POST /auth/verify-otp ─────────────────────────────────────────────────────

  describe('POST /api/v1/auth/verify-otp', () => {
    it('400 — missing fields', async () => {
      const res = await request(app).post('/api/v1/auth/verify-otp').send({});
      expect(res.statusCode).toBe(400);
    });

    it('200 — valid OTP verified', async () => {
      const userWithOtp = {
        ...mockUser,
        otp: { code: '5678', expiresAt: new Date(Date.now() + 5 * 60 * 1000) },
      };
      userRepo.findByPrimaryMobile.mockResolvedValue(userWithOtp);
      userRepo.clearOtp.mockResolvedValue(userWithOtp);

      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ mobileNumber: '9876543210', otp: '5678' });
      expect(res.statusCode).toBe(200);
    });
  });

  // ── POST /auth/reset-password ─────────────────────────────────────────────────

  describe('POST /api/v1/auth/reset-password', () => {
    it('400 — missing fields', async () => {
      const res = await request(app).post('/api/v1/auth/reset-password').send({});
      expect(res.statusCode).toBe(400);
    });

    it('404 — user not found', async () => {
      userRepo.findByPrimaryMobile.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({ mobileNumber: '9876543210', newPassword: 'New@12345', confirmPassword: 'New@12345' });
      expect(res.statusCode).toBe(404);
    });
  });

  // ── GET /auth/validate-token ──────────────────────────────────────────────────

  describe('GET /api/v1/auth/validate-token', () => {
    it('401 — no token', async () => {
      const res = await request(app).get('/api/v1/auth/validate-token');
      expect(res.statusCode).toBe(401);
    });

    it('401 — invalid token', async () => {
      const res = await request(app)
        .get('/api/v1/auth/validate-token')
        .set('Authorization', 'Bearer invalidtoken');
      expect(res.statusCode).toBe(401);
    });

    it('200 — valid token', async () => {
      const token = jwt.sign({ sub: mockUser._id }, process.env.JWT_SECRET || 'test_secret');
      userRepo.findById.mockResolvedValue(mockUser);

      const res = await request(app)
        .get('/api/v1/auth/validate-token')
        .set('Authorization', `Bearer ${token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.valid).toBe(true);
    });
  });

  // ── POST /auth/logout ─────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/logout', () => {
    it('401 — no token', async () => {
      const res = await request(app).post('/api/v1/auth/logout').send({ refreshToken: 'x' });
      expect(res.statusCode).toBe(401);
    });

    it('200 — successful logout', async () => {
      const token = jwt.sign({ sub: mockUser._id }, process.env.JWT_SECRET || 'test_secret');
      userRepo.findById.mockResolvedValue(mockUser);
      userRepo.removeRefreshToken.mockResolvedValue(true);

      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .send({ refreshToken: 'sometoken' });
      expect(res.statusCode).toBe(200);
    });
  });
});
