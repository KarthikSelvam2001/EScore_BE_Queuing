const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));

const mockPermission = {
  _id: '64f1a2b3c4d5e6f7a8b9c0d1',
  module: 'paint',
  action: 'create',
  permissionCode: 'paint.create',
  description: 'Create paint product',
};

jest.mock('../src/repositories/permission.repository', () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  findByCode: jest.fn(),
  findByIds: jest.fn(),
  create: jest.fn(),
  insertMany: jest.fn(),
  updateById: jest.fn(),
  deleteById: jest.fn(),
}));

jest.mock('../src/repositories/user.repository', () => ({
  findById: jest.fn(),
}));

jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));

const permissionRepo = require('../src/repositories/permission.repository');
const userRepo = require('../src/repositories/user.repository');

const mockUser = {
  _id: '64f1a2b3c4d5e6f7a8b9c0d9',
  username: 'superadmin',
  roleId: '64f1a2b3c4d5e6f7a8b9c0d2',
};

const getToken = () =>
  jwt.sign({ sub: mockUser._id, username: mockUser.username }, process.env.JWT_SECRET || 'test_secret');

const authHeader = () => ({ Authorization: `Bearer ${getToken()}` });

describe('Permissions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findById.mockResolvedValue(mockUser);
  });

  // ─── GET /permissions ────────────────────────────────────────────────────────

  describe('GET /api/v1/permissions', () => {
    it('should return 200 with permissions list', async () => {
      permissionRepo.findAll.mockResolvedValue([mockPermission]);

      const res = await request(app).get('/api/v1/permissions').set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.permissions).toHaveLength(1);
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get('/api/v1/permissions');
      expect(res.statusCode).toBe(401);
    });
  });

  // ─── GET /permissions/:id ────────────────────────────────────────────────────

  describe('GET /api/v1/permissions/:id', () => {
    it('should return 200 with permission', async () => {
      permissionRepo.findById.mockResolvedValue(mockPermission);

      const res = await request(app)
        .get(`/api/v1/permissions/${mockPermission._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.permission.permissionCode).toBe('paint.create');
    });

    it('should return 404 if permission not found', async () => {
      permissionRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/permissions/${mockPermission._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(404);
    });

    it('should return 400 for invalid mongo ID', async () => {
      const res = await request(app)
        .get('/api/v1/permissions/invalid-id')
        .set(authHeader());

      expect(res.statusCode).toBe(400);
    });
  });

  // ─── POST /permissions ───────────────────────────────────────────────────────

  describe('POST /api/v1/permissions', () => {
    it('should return 201 on successful creation', async () => {
      permissionRepo.findByCode.mockResolvedValue(null);
      permissionRepo.create.mockResolvedValue(mockPermission);

      const res = await request(app)
        .post('/api/v1/permissions')
        .set(authHeader())
        .send({ module: 'paint', action: 'create', description: 'Create paint product' });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('should return 400 if module is missing', async () => {
      const res = await request(app)
        .post('/api/v1/permissions')
        .set(authHeader())
        .send({ action: 'create' });

      expect(res.statusCode).toBe(400);
    });

    it('should return 409 if permission already exists', async () => {
      permissionRepo.findByCode.mockResolvedValue(mockPermission);

      const res = await request(app)
        .post('/api/v1/permissions')
        .set(authHeader())
        .send({ module: 'paint', action: 'create' });

      expect(res.statusCode).toBe(409);
    });
  });

  // ─── PUT /permissions/:id ────────────────────────────────────────────────────

  describe('PUT /api/v1/permissions/:id', () => {
    it('should return 200 on successful update', async () => {
      permissionRepo.findById.mockResolvedValue(mockPermission);
      permissionRepo.findByCode.mockResolvedValue(null);
      permissionRepo.updateById.mockResolvedValue({ ...mockPermission, description: 'Updated' });

      const res = await request(app)
        .put(`/api/v1/permissions/${mockPermission._id}`)
        .set(authHeader())
        .send({ description: 'Updated' });

      expect(res.statusCode).toBe(200);
    });

    it('should return 404 if permission not found', async () => {
      permissionRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .put(`/api/v1/permissions/${mockPermission._id}`)
        .set(authHeader())
        .send({ description: 'Updated' });

      expect(res.statusCode).toBe(404);
    });
  });

  // ─── DELETE /permissions/:id ─────────────────────────────────────────────────

  describe('DELETE /api/v1/permissions/:id', () => {
    it('should return 200 on successful delete', async () => {
      permissionRepo.findById.mockResolvedValue(mockPermission);
      permissionRepo.deleteById.mockResolvedValue(mockPermission);

      const res = await request(app)
        .delete(`/api/v1/permissions/${mockPermission._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(200);
    });

    it('should return 404 if permission not found', async () => {
      permissionRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .delete(`/api/v1/permissions/${mockPermission._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(404);
    });
  });
});
