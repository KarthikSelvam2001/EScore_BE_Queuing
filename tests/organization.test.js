const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));

const mockOrg = {
  _id: '64f1a2b3c4d5e6f7a8b9c0d4',
  name: 'ColorCraft Paints Pvt Ltd',
  code: 'COLORCRAFT',
  email: 'admin@colorcraft.com',
  phone: '+11000000001',
  status: 'active',
  deletedAt: null,
};

jest.mock('../src/repositories/organization.repository', () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  findByCode: jest.fn(),
  findByEmail: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  softDeleteById: jest.fn(),
  updateStatus: jest.fn(),
}));

jest.mock('../src/repositories/user.repository', () => ({
  findById: jest.fn(),
}));

jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));

const orgRepo = require('../src/repositories/organization.repository');
const userRepo = require('../src/repositories/user.repository');

const mockUser = { _id: '64f1a2b3c4d5e6f7a8b9c0d9', username: 'superadmin', roleId: null };

const getToken = () =>
  jwt.sign(
    { sub: mockUser._id, username: mockUser.username },
    process.env.JWT_SECRET || 'test_secret'
  );

const authHeader = () => ({ Authorization: `Bearer ${getToken()}` });

describe('Organizations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findById.mockResolvedValue(mockUser);
  });

  // ─── GET /organizations ──────────────────────────────────────────────────────

  describe('GET /api/v1/organizations', () => {
    it('should return 200 with organizations list', async () => {
      orgRepo.findAll.mockResolvedValue([mockOrg]);

      const res = await request(app).get('/api/v1/organizations').set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.organizations).toHaveLength(1);
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get('/api/v1/organizations');
      expect(res.statusCode).toBe(401);
    });
  });

  // ─── GET /organizations/:id ──────────────────────────────────────────────────

  describe('GET /api/v1/organizations/:id', () => {
    it('should return 200 with organization', async () => {
      orgRepo.findById.mockResolvedValue(mockOrg);

      const res = await request(app).get(`/api/v1/organizations/${mockOrg._id}`).set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.organization.code).toBe('COLORCRAFT');
    });

    it('should return 404 if organization not found', async () => {
      orgRepo.findById.mockResolvedValue(null);

      const res = await request(app).get(`/api/v1/organizations/${mockOrg._id}`).set(authHeader());

      expect(res.statusCode).toBe(404);
    });

    it('should return 400 for invalid mongo ID', async () => {
      const res = await request(app).get('/api/v1/organizations/invalid-id').set(authHeader());

      expect(res.statusCode).toBe(400);
    });
  });

  // ─── POST /organizations ─────────────────────────────────────────────────────

  describe('POST /api/v1/organizations', () => {
    it('should return 201 on successful creation', async () => {
      orgRepo.findByCode.mockResolvedValue(null);
      orgRepo.findByEmail.mockResolvedValue(null);
      orgRepo.create.mockResolvedValue(mockOrg);

      const res = await request(app)
        .post('/api/v1/organizations')
        .set(authHeader())
        .send({
          name: 'ColorCraft Paints Pvt Ltd',
          code: 'COLORCRAFT',
          email: 'admin@colorcraft.com',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('should return 400 if required fields are missing', async () => {
      const res = await request(app)
        .post('/api/v1/organizations')
        .set(authHeader())
        .send({ name: 'ColorCraft Paints Pvt Ltd' });

      expect(res.statusCode).toBe(400);
    });

    it('should return 409 if code already exists', async () => {
      orgRepo.findByCode.mockResolvedValue(mockOrg);
      orgRepo.findByEmail.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/organizations')
        .set(authHeader())
        .send({
          name: 'ColorCraft Paints Pvt Ltd',
          code: 'COLORCRAFT',
          email: 'admin@colorcraft.com',
        });

      expect(res.statusCode).toBe(409);
    });

    it('should return 409 if email already exists', async () => {
      orgRepo.findByCode.mockResolvedValue(null);
      orgRepo.findByEmail.mockResolvedValue(mockOrg);

      const res = await request(app)
        .post('/api/v1/organizations')
        .set(authHeader())
        .send({
          name: 'ColorCraft Paints Pvt Ltd',
          code: 'COLORCRAFT',
          email: 'admin@colorcraft.com',
        });

      expect(res.statusCode).toBe(409);
    });
  });

  // ─── PUT /organizations/:id ──────────────────────────────────────────────────

  describe('PUT /api/v1/organizations/:id', () => {
    it('should return 200 on successful update', async () => {
      orgRepo.findById.mockResolvedValue(mockOrg);
      orgRepo.findByCode.mockResolvedValue(null);
      orgRepo.findByEmail.mockResolvedValue(null);
      orgRepo.updateById.mockResolvedValue({ ...mockOrg, name: 'Acme Corporation' });

      const res = await request(app)
        .put(`/api/v1/organizations/${mockOrg._id}`)
        .set(authHeader())
        .send({ name: 'ColorCraft Paints & Coatings' });

      expect(res.statusCode).toBe(200);
    });

    it('should return 404 if organization not found', async () => {
      orgRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .put(`/api/v1/organizations/${mockOrg._id}`)
        .set(authHeader())
        .send({ name: 'ColorCraft Paints & Coatings' });

      expect(res.statusCode).toBe(404);
    });
  });

  // ─── PATCH /organizations/:id/status ────────────────────────────────────────

  describe('PATCH /api/v1/organizations/:id/status', () => {
    it('should return 200 on successful status update', async () => {
      orgRepo.findById.mockResolvedValue(mockOrg);
      orgRepo.updateStatus.mockResolvedValue({ ...mockOrg, status: 'inactive' });

      const res = await request(app)
        .patch(`/api/v1/organizations/${mockOrg._id}/status`)
        .set(authHeader())
        .send({ status: 'inactive' });

      expect(res.statusCode).toBe(200);
    });

    it('should return 400 for invalid status value', async () => {
      const res = await request(app)
        .patch(`/api/v1/organizations/${mockOrg._id}/status`)
        .set(authHeader())
        .send({ status: 'suspended' });

      expect(res.statusCode).toBe(400);
    });

    it('should return 404 if organization not found', async () => {
      orgRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .patch(`/api/v1/organizations/${mockOrg._id}/status`)
        .set(authHeader())
        .send({ status: 'inactive' });

      expect(res.statusCode).toBe(404);
    });
  });

  // ─── DELETE /organizations/:id ───────────────────────────────────────────────

  describe('DELETE /api/v1/organizations/:id', () => {
    it('should return 200 on successful soft delete', async () => {
      orgRepo.findById.mockResolvedValue(mockOrg);
      orgRepo.softDeleteById.mockResolvedValue({ ...mockOrg, deletedAt: new Date() });

      const res = await request(app)
        .delete(`/api/v1/organizations/${mockOrg._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(200);
    });

    it('should return 404 if organization not found', async () => {
      orgRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .delete(`/api/v1/organizations/${mockOrg._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(404);
    });
  });
});
