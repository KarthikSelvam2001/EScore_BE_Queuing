const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));

const mockPermission = {
  _id: '64f1a2b3c4d5e6f7a8b9c0d3',
  permissionCode: 'paint.create',
};

const mockRole = {
  _id: '64f1a2b3c4d5e6f7a8b9c0d2',
  roleName: 'Paint Supervisor',
  roleCode: 'PAINT_SUPERVISOR',
  permissions: [mockPermission],
  isSystemRole: false,
  isActive: true,
};

const mockSystemRole = {
  ...mockRole,
  _id: '64f1a2b3c4d5e6f7a8b9c0d5',
  roleName: 'Super Admin',
  roleCode: 'SUPER_ADMIN',
  isSystemRole: true,
};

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

jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));

const roleRepo = require('../src/repositories/role.repository');
const permissionRepo = require('../src/repositories/permission.repository');
const userRepo = require('../src/repositories/user.repository');

const mockUser = { _id: '64f1a2b3c4d5e6f7a8b9c0d9', username: 'superadmin', roleId: null };

const getToken = () =>
  jwt.sign({ sub: mockUser._id, username: mockUser.username }, process.env.JWT_SECRET || 'test_secret');

const authHeader = () => ({ Authorization: `Bearer ${getToken()}` });

describe('Roles', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findById.mockResolvedValue(mockUser);
  });

  // ─── GET /roles ──────────────────────────────────────────────────────────────

  describe('GET /api/v1/roles', () => {
    it('should return 200 with roles list', async () => {
      roleRepo.findAll.mockResolvedValue([mockRole]);

      const res = await request(app).get('/api/v1/roles').set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.roles).toHaveLength(1);
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get('/api/v1/roles');
      expect(res.statusCode).toBe(401);
    });
  });

  // ─── GET /roles/:id ──────────────────────────────────────────────────────────

  describe('GET /api/v1/roles/:id', () => {
    it('should return 200 with role', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);

      const res = await request(app)
        .get(`/api/v1/roles/${mockRole._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.role.roleCode).toBe('PAINT_SUPERVISOR');
    });

    it('should return 404 if role not found', async () => {
      roleRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/roles/${mockRole._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(404);
    });
  });

  // ─── POST /roles ─────────────────────────────────────────────────────────────

  describe('POST /api/v1/roles', () => {
    it('should return 201 on successful creation', async () => {
      roleRepo.findByCode.mockResolvedValue(null);
      roleRepo.create.mockResolvedValue(mockRole);

      const res = await request(app)
        .post('/api/v1/roles')
        .set(authHeader())
        .send({ roleName: 'Paint Supervisor', roleCode: 'PAINT_SUPERVISOR' });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('should return 400 if roleName is missing', async () => {
      const res = await request(app)
        .post('/api/v1/roles')
        .set(authHeader())
        .send({ roleCode: 'PAINT_SUPERVISOR' });

      expect(res.statusCode).toBe(400);
    });

    it('should return 409 if roleCode already exists', async () => {
      roleRepo.findByCode.mockResolvedValue(mockRole);

      const res = await request(app)
        .post('/api/v1/roles')
        .set(authHeader())
        .send({ roleName: 'Paint Supervisor', roleCode: 'PAINT_SUPERVISOR' });

      expect(res.statusCode).toBe(409);
    });
  });

  // ─── PUT /roles/:id ──────────────────────────────────────────────────────────

  describe('PUT /api/v1/roles/:id', () => {
    it('should return 200 on successful update', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);
      roleRepo.findByCode.mockResolvedValue(null);
      roleRepo.updateById.mockResolvedValue({ ...mockRole, description: 'Updated' });

      const res = await request(app)
        .put(`/api/v1/roles/${mockRole._id}`)
        .set(authHeader())
        .send({ description: 'Updated' });

      expect(res.statusCode).toBe(200);
    });

    it('should return 403 when updating a system role', async () => {
      roleRepo.findById.mockResolvedValue(mockSystemRole);

      const res = await request(app)
        .put(`/api/v1/roles/${mockSystemRole._id}`)
        .set(authHeader())
        .send({ description: 'Attempt update' });

      expect(res.statusCode).toBe(403);
    });
  });

  // ─── DELETE /roles/:id ───────────────────────────────────────────────────────

  describe('DELETE /api/v1/roles/:id', () => {
    it('should return 200 on successful delete', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);
      roleRepo.deleteById.mockResolvedValue(mockRole);

      const res = await request(app)
        .delete(`/api/v1/roles/${mockRole._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(200);
    });

    it('should return 403 when deleting a system role', async () => {
      roleRepo.findById.mockResolvedValue(mockSystemRole);

      const res = await request(app)
        .delete(`/api/v1/roles/${mockSystemRole._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(403);
    });
  });

  // ─── POST /roles/:id/permissions ─────────────────────────────────────────────

  describe('POST /api/v1/roles/:id/permissions', () => {
    it('should return 200 on successful permission assignment', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);
      permissionRepo.findByIds.mockResolvedValue([mockPermission]);
      roleRepo.assignPermissions.mockResolvedValue({ ...mockRole, permissions: [mockPermission] });

      const res = await request(app)
        .post(`/api/v1/roles/${mockRole._id}/permissions`)
        .set(authHeader())
        .send({ permissions: [mockPermission._id] });

      expect(res.statusCode).toBe(200);
    });

    it('should return 400 if permissions array is empty', async () => {
      const res = await request(app)
        .post(`/api/v1/roles/${mockRole._id}/permissions`)
        .set(authHeader())
        .send({ permissions: [] });

      expect(res.statusCode).toBe(400);
    });

    it('should return 404 if a permission ID does not exist', async () => {
      roleRepo.findById.mockResolvedValue(mockRole);
      permissionRepo.findByIds.mockResolvedValue([]);

      const res = await request(app)
        .post(`/api/v1/roles/${mockRole._id}/permissions`)
        .set(authHeader())
        .send({ permissions: [mockPermission._id] });

      expect(res.statusCode).toBe(404);
    });
  });
});
