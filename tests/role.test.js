const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));
jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));

jest.mock('../src/repositories/role.repository', () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  findByCode: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  assignPermissions: jest.fn(),
  deleteById: jest.fn(),
}));

jest.mock('../src/repositories/permission.repository', () => ({
  findByIds: jest.fn(),
}));

jest.mock('../src/repositories/user.repository', () => ({
  findById: jest.fn(),
}));

const roleRepo = require('../src/repositories/role.repository');
const permissionRepo = require('../src/repositories/permission.repository');
const userRepo = require('../src/repositories/user.repository');

const ROLE_ID   = '64f000000000000000000002';
const PERM_ID   = '64f000000000000000000003';
const USER_ID   = '64f000000000000000000009';

const mockPermission = { _id: PERM_ID, permissionCode: 'shop.create' };

const mockRole = {
  _id: ROLE_ID,
  roleName: 'Custom Role',
  roleCode: 'CUSTOM_ROLE',
  permissions: [mockPermission],
  isSystemRole: false,
  isActive: true,
};

const mockSystemRole = { ...mockRole, _id: '64f000000000000000000005', roleCode: 'SUPER_ADMIN', isSystemRole: true };

const makeUser = () => ({
  _id: USER_ID,
  isActive: true,
  roleId: {
    _id: '64f000000000000000000020',
    roleCode: 'SUPER_ADMIN',
    isActive: true,
    permissions: [
      { permissionCode: 'role.create' },
      { permissionCode: 'role.read' },
      { permissionCode: 'role.update' },
      { permissionCode: 'role.delete' },
    ],
  },
  toSafeObject() { return { _id: this._id }; },
});

const getToken = () => jwt.sign({ sub: USER_ID }, process.env.JWT_SECRET || 'test_secret');
const auth = () => ({ Authorization: `Bearer ${getToken()}` });

describe('Roles', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findById.mockResolvedValue(makeUser());
  });

  // ── GET /roles ────────────────────────────────────────────────────────────────

  describe('GET /api/v1/roles', () => {
    it('200 — returns list', async () => {
      roleRepo.findAll.mockResolvedValue([mockRole]);

      const res = await request(app).get('/api/v1/roles').set(auth());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.roles).toHaveLength(1);
    });

    it('401 — no token', async () => {
      const res = await request(app).get('/api/v1/roles');
      expect(res.statusCode).toBe(401);
    });
  });

  // ── GET /roles/:id ────────────────────────────────────────────────────────────

  describe('GET /api/v1/roles/:id', () => {
    it('200 — returns role', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);

      const res = await request(app).get(`/api/v1/roles/${ROLE_ID}`).set(auth());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.role.roleCode).toBe('CUSTOM_ROLE');
    });

    it('404 — not found', async () => {
      roleRepo.findById.mockResolvedValue(null);

      const res = await request(app).get(`/api/v1/roles/${ROLE_ID}`).set(auth());
      expect(res.statusCode).toBe(404);
    });
  });

  // ── POST /roles ───────────────────────────────────────────────────────────────

  describe('POST /api/v1/roles', () => {
    it('201 — created', async () => {
      roleRepo.findByCode.mockResolvedValue(null);
      roleRepo.create.mockResolvedValue(mockRole);

      const res = await request(app)
        .post('/api/v1/roles')
        .set(auth())
        .send({ roleName: 'Custom Role', roleCode: 'CUSTOM_ROLE' });

      expect(res.statusCode).toBe(201);
    });

    it('400 — missing roleName', async () => {
      const res = await request(app)
        .post('/api/v1/roles')
        .set(auth())
        .send({ roleCode: 'CUSTOM_ROLE' });
      expect(res.statusCode).toBe(400);
    });

    it('409 — roleCode exists', async () => {
      roleRepo.findByCode.mockResolvedValue(mockRole);

      const res = await request(app)
        .post('/api/v1/roles')
        .set(auth())
        .send({ roleName: 'Custom Role', roleCode: 'CUSTOM_ROLE' });
      expect(res.statusCode).toBe(409);
    });
  });

  // ── PUT /roles/:id ────────────────────────────────────────────────────────────

  describe('PUT /api/v1/roles/:id', () => {
    it('200 — updated', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);
      roleRepo.findByCode.mockResolvedValue(null);
      roleRepo.updateById.mockResolvedValue({ ...mockRole, roleName: 'Updated' });

      const res = await request(app)
        .put(`/api/v1/roles/${ROLE_ID}`)
        .set(auth())
        .send({ roleName: 'Updated' });
      expect(res.statusCode).toBe(200);
    });

    it('403 — system role cannot be modified', async () => {
      roleRepo.findById.mockResolvedValue(mockSystemRole);

      const res = await request(app)
        .put(`/api/v1/roles/${mockSystemRole._id}`)
        .set(auth())
        .send({ roleName: 'Attempt' });
      expect(res.statusCode).toBe(403);
    });

    it('404 — not found', async () => {
      roleRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .put(`/api/v1/roles/${ROLE_ID}`)
        .set(auth())
        .send({ roleName: 'Updated' });
      expect(res.statusCode).toBe(404);
    });
  });

  // ── DELETE /roles/:id ─────────────────────────────────────────────────────────

  describe('DELETE /api/v1/roles/:id', () => {
    it('200 — deleted', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);
      roleRepo.deleteById.mockResolvedValue(mockRole);

      const res = await request(app).delete(`/api/v1/roles/${ROLE_ID}`).set(auth());
      expect(res.statusCode).toBe(200);
    });

    it('403 — system role cannot be deleted', async () => {
      roleRepo.findById.mockResolvedValue(mockSystemRole);

      const res = await request(app).delete(`/api/v1/roles/${mockSystemRole._id}`).set(auth());
      expect(res.statusCode).toBe(403);
    });

    it('404 — not found', async () => {
      roleRepo.findById.mockResolvedValue(null);

      const res = await request(app).delete(`/api/v1/roles/${ROLE_ID}`).set(auth());
      expect(res.statusCode).toBe(404);
    });
  });

  // ── POST /roles/:id/permissions ───────────────────────────────────────────────

  describe('POST /api/v1/roles/:id/permissions', () => {
    it('200 — permissions assigned', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);
      permissionRepo.findByIds.mockResolvedValue([mockPermission]);
      roleRepo.assignPermissions.mockResolvedValue({ ...mockRole, permissions: [mockPermission] });

      const res = await request(app)
        .post(`/api/v1/roles/${ROLE_ID}/permissions`)
        .set(auth())
        .send({ permissions: [PERM_ID] });
      expect(res.statusCode).toBe(200);
    });

    it('400 — empty permissions array', async () => {
      const res = await request(app)
        .post(`/api/v1/roles/${ROLE_ID}/permissions`)
        .set(auth())
        .send({ permissions: [] });
      expect(res.statusCode).toBe(400);
    });

    it('404 — permission id not found', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);
      permissionRepo.findByIds.mockResolvedValue([]);

      const res = await request(app)
        .post(`/api/v1/roles/${ROLE_ID}/permissions`)
        .set(auth())
        .send({ permissions: [PERM_ID] });
      expect(res.statusCode).toBe(404);
    });
  });
});
