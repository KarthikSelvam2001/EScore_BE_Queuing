const request = require('supertest');
const app = require('../app');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));

const mockUser = {
  _id: '64f1a2b3c4d5e6f7a8b9c0d1',
  name: 'Suresh Painter',
  username: 'sureshpainter',
  mobileNumber: '+919876543210',
  email: 'suresh@colorcraft.com',
  isActive: true,
  toSafeObject() {
    return { _id: this._id, name: this.name, username: this.username };
  },
};

jest.mock('../src/repositories/user.repository', () => ({
  findByUsername: jest.fn(),
  findByMobile: jest.fn(),
  findByEmail: jest.fn(),
  findByUsernameOrMobile: jest.fn(),
  findById: jest.fn(),
  findByRefreshToken: jest.fn(),
  create: jest.fn(),
  addRefreshToken: jest.fn(),
  removeRefreshToken: jest.fn(),
  clearAllRefreshTokens: jest.fn(),
}));

const userRepo = require('../src/repositories/user.repository');

describe('Auth', () => {
  beforeEach(() => jest.clearAllMocks());

  // ─── Register ────────────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/register', () => {
    it('should return 201 on successful registration', async () => {
      userRepo.findByUsername.mockResolvedValue(null);
      userRepo.findByMobile.mockResolvedValue(null);
      userRepo.findByEmail.mockResolvedValue(null);
      userRepo.create.mockResolvedValue(mockUser);

      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Suresh Painter',
        username: 'sureshpainter',
        mobileNumber: '+919876543210',
        email: 'suresh@colorcraft.com',
        password: 'Paint@123',
        confirmPassword: 'Paint@123',
      });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('should return 400 if required fields are missing', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({});
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if passwords do not match', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Suresh Painter',
        username: 'sureshpainter',
        mobileNumber: '+919876543210',
        email: 'suresh@colorcraft.com',
        password: 'Paint@123',
        confirmPassword: 'Different@123',
      });
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 409 if username already exists', async () => {
      userRepo.findByUsername.mockResolvedValue(mockUser);
      userRepo.findByMobile.mockResolvedValue(null);
      userRepo.findByEmail.mockResolvedValue(null);

      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Suresh Painter',
        username: 'sureshpainter',
        mobileNumber: '+919876543210',
        email: 'suresh@colorcraft.com',
        password: 'Paint@123',
        confirmPassword: 'Paint@123',
      });

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
    });
  });

  // ─── Login ───────────────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/login', () => {
    it('should return 400 if body is empty', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({});
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 401 if user not found', async () => {
      userRepo.findByUsernameOrMobile.mockResolvedValue(null);

      const res = await request(app).post('/api/v1/auth/login').send({
        usernameOrMobile: 'notexist',
        password: 'Paint@123',
      });

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 401 if password is wrong', async () => {
      userRepo.findByUsernameOrMobile.mockResolvedValue({
        ...mockUser,
        comparePassword: jest.fn().mockResolvedValue(false),
      });

      const res = await request(app).post('/api/v1/auth/login').send({
        usernameOrMobile: 'suresh_painter',
        password: 'WrongPaint@123',
      });

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ─── Validate Token ──────────────────────────────────────────────────────────

  describe('GET /api/v1/auth/validate-token', () => {
    it('should return 401 if no token provided', async () => {
      const res = await request(app).get('/api/v1/auth/validate-token');
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 401 if token is invalid', async () => {
      const res = await request(app)
        .get('/api/v1/auth/validate-token')
        .set('Authorization', 'Bearer invalidtoken');
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ─── Refresh Token ───────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/refresh-token', () => {
    it('should return 400 if refreshToken is missing', async () => {
      const res = await request(app).post('/api/v1/auth/refresh-token').send({});
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 401 if refreshToken is invalid', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh-token')
        .send({ refreshToken: 'invalidtoken' });
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ─── Forgot Password ─────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/forgot-password', () => {
    it('should return 400 if mobileNumber is missing', async () => {
      const res = await request(app).post('/api/v1/auth/forgot-password').send({});
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 404 if user not found', async () => {
      userRepo.findByMobile.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ mobileNumber: '+919876543210' });

      expect(res.statusCode).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});
