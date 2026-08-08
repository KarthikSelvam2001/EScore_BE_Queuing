const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));
jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));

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

const permissionRepo = require('../src/repositories/permission.repository');
const userRepo = require('../src/repositories/user.repository');

const PERM_ID = '64f000000000000000000001';
const USER_ID = '64f000000000000000000009';

const mockPermission = {
  _id: PERM_ID,
  module: 'shop',
  action: 'create',
  permissionCode: 'shop.create',
  description: 'Create shop',
};

const makeUser = () => ({
  _id: USER_ID,
  isActive: true,
  roleId: {
    _id: '64f000000000000000000020',
    roleCode: 'SUPER_ADMIN',
    isActive: true,
    permissions: [
      { permissionCode: 'permission.create' },
      { permissionCode: 'permission.read' },
      { permissionCode: 'permission.update' },
      { permissionCode: 'permission.delete' },
    ],
  },
  toSafeObject() { return { _id: this._id }; },
});

const getToken = () =>
  jwt.sign({ sub: USER_ID }, process.env.JWT_SECRET || 'test_secret');

const auth = () => ({ Authorization: `Bearer ${getToken()}` });

describe('Permissions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findById.mockResolvedValue(makeUser());
  });

  // ── GET /permissions ──────────────────────────────────────────────────────────

  describe('GET /api/v1/permissions', () => {
    it('200 — returns list', async () => {
      permissionRepo.findAll.mockResolvedValue([mockPermission]);

      const res = await request(app).get('/api/v1/permissions').set(auth());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.permissions).toHaveLength(1);
    });

    it('401 — no token', async () => {
      const res = await request(app).get('/api/v1/permissions');
      expect(res.statusCode).toBe(401);
    });
  });

  // ── GET /permissions/:id ──────────────────────────────────────────────────────

  describe('GET /api/v1/permissions/:id', () => {
    it('200 — returns permission', async () => {
      permissionRepo.findById.mockResolvedValue(mockPermission);

      const res = await request(app).get(`/api/v1/permissions/${PERM_ID}`).set(auth());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.permission.permissionCode).toBe('shop.create');
    });

    it('404 — not found', async () => {
      permissionRepo.findById.mockResolvedValue(null);

      const res = await request(app).get(`/api/v1/permissions/${PERM_ID}`).set(auth());
      expect(res.statusCode).toBe(404);
    });

    it('400 — invalid mongo id', async () => {
      const res = await request(app).get('/api/v1/permissions/invalid-id').set(auth());
      expect(res.statusCode).toBe(400);
    });
  });

  // ── POST /permissions ─────────────────────────────────────────────────────────

  describe('POST /api/v1/permissions', () => {
    it('201 — created', async () => {
      permissionRepo.findByCode.mockResolvedValue(null);
      permissionRepo.create.mockResolvedValue(mockPermission);

      const res = await request(app)
        .post('/api/v1/permissions')
        .set(auth())
        .send({ module: 'shop', action: 'create', description: 'Create shop' });

      expect(res.statusCode).toBe(201);
    });

    it('400 — missing module', async () => {
      const res = await request(app)
        .post('/api/v1/permissions')
        .set(auth())
        .send({ action: 'create' });
      expect(res.statusCode).toBe(400);
    });

    it('409 — already exists', async () => {
      permissionRepo.findByCode.mockResolvedValue(mockPermission);

      const res = await request(app)
        .post('/api/v1/permissions')
        .set(auth())
        .send({ module: 'shop', action: 'create' });
      expect(res.statusCode).toBe(409);
    });
  });

  // ── PUT /permissions/:id ──────────────────────────────────────────────────────

  describe('PUT /api/v1/permissions/:id', () => {
    it('200 — updated', async () => {
      permissionRepo.findById.mockResolvedValue(mockPermission);
      permissionRepo.findByCode.mockResolvedValue(null);
      permissionRepo.updateById.mockResolvedValue({ ...mockPermission, description: 'Updated' });

      const res = await request(app)
        .put(`/api/v1/permissions/${PERM_ID}`)
        .set(auth())
        .send({ description: 'Updated' });
      expect(res.statusCode).toBe(200);
    });

    it('404 — not found', async () => {
      permissionRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .put(`/api/v1/permissions/${PERM_ID}`)
        .set(auth())
        .send({ description: 'Updated' });
      expect(res.statusCode).toBe(404);
    });
  });

  // ── DELETE /permissions/:id ───────────────────────────────────────────────────

  describe('DELETE /api/v1/permissions/:id', () => {
    it('200 — deleted', async () => {
      permissionRepo.findById.mockResolvedValue(mockPermission);
      permissionRepo.deleteById.mockResolvedValue(mockPermission);

      const res = await request(app).delete(`/api/v1/permissions/${PERM_ID}`).set(auth());
      expect(res.statusCode).toBe(200);
    });

    it('404 — not found', async () => {
      permissionRepo.findById.mockResolvedValue(null);

      const res = await request(app).delete(`/api/v1/permissions/${PERM_ID}`).set(auth());
      expect(res.statusCode).toBe(404);
    });
  });
});
