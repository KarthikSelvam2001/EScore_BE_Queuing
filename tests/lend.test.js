const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));

const mockCustomer = {
  _id: '64f1a2b3c4d5e6f7a8b9c0e1',
  mobileNumber: '+919876543210',
};

const mockLend = {
  _id: '64f1a2b3c4d5e6f7a8b9c0e2',
  name: 'Murugan Paints',
  aadhaarNumber: '123456789012',
  phoneNumber: '+919876543210',
  endDate: '2099-12-31T00:00:00.000Z',
  totalAmount: 50000,
  lendAmount: 20000,
  remarks: 'Regular dealer, trusted',
  gstInvoiceNumber: 'GST2025001',
  gstBillFile: 'https://example.com/bills/gst2025001.pdf',
  confirmed: true,
  status: 'pending',
  customerId: { _id: '64f1a2b3c4d5e6f7a8b9c0e1', mobileNumber: '+919876543210' },
  createdBy: { _id: '64f1a2b3c4d5e6f7a8b9c0d9', name: 'Selvam Paints', username: 'selvam_shopowner' },
  organizationId: '64f1a2b3c4d5e6f7a8b9c0d4',
  toObject() { return { ...this, toObject: undefined }; },
};

jest.mock('../src/repositories/lend.repository', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
}));

jest.mock('../src/repositories/customer.repository', () => ({
  findByMobile: jest.fn(),
  create: jest.fn(),
}));

jest.mock('../src/repositories/user.repository', () => ({
  findById: jest.fn(),
}));

jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));

const lendRepo     = require('../src/repositories/lend.repository');
const customerRepo = require('../src/repositories/customer.repository');
const userRepo     = require('../src/repositories/user.repository');

const mockUser = {
  _id: '64f1a2b3c4d5e6f7a8b9c0d9',
  username: 'selvam_shopowner',
  organizationId: '64f1a2b3c4d5e6f7a8b9c0d4',
  roleId: { roleCode: 'SHOP_OWNER' },
};

const getToken = () =>
  jwt.sign({ sub: mockUser._id, username: mockUser.username }, process.env.JWT_SECRET || 'test_secret');

const authHeader = () => ({ Authorization: `Bearer ${getToken()}` });

const validBody = {
  name: 'Murugan Paints',
  aadhaarNumber: '123456789012',
  phoneNumber: '+919876543210',
  endDate: '2099-12-31',
  totalAmount: 50000,
  lendAmount: 20000,
  remarks: 'Regular dealer, trusted',
  confirmed: true,
};

describe('Lends', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findById.mockResolvedValue(mockUser);
  });

  // ─── POST /lends ─────────────────────────────────────────────────────────────

  describe('POST /api/v1/lends', () => {
    it('should return 201 on successful lend creation', async () => {
      customerRepo.findByMobile.mockResolvedValue(mockCustomer);
      lendRepo.create.mockResolvedValue(mockLend);

      const res = await request(app)
        .post('/api/v1/lends')
        .set(authHeader())
        .send(validBody);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.lend.status).toBe('pending');
    });

    it('should create a new customer if not found', async () => {
      customerRepo.findByMobile.mockResolvedValue(null);
      customerRepo.create.mockResolvedValue(mockCustomer);
      lendRepo.create.mockResolvedValue(mockLend);

      const res = await request(app)
        .post('/api/v1/lends')
        .set(authHeader())
        .send(validBody);

      expect(res.statusCode).toBe(201);
      expect(customerRepo.create).toHaveBeenCalledWith({ mobileNumber: validBody.phoneNumber });
    });

    it('should return 401 without token', async () => {
      const res = await request(app).post('/api/v1/lends').send(validBody);
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if confirmed is false', async () => {
      const res = await request(app)
        .post('/api/v1/lends')
        .set(authHeader())
        .send({ ...validBody, confirmed: false });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if aadhaarNumber is not 12 digits', async () => {
      const res = await request(app)
        .post('/api/v1/lends')
        .set(authHeader())
        .send({ ...validBody, aadhaarNumber: '12345678901' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if aadhaarNumber contains letters', async () => {
      const res = await request(app)
        .post('/api/v1/lends')
        .set(authHeader())
        .send({ ...validBody, aadhaarNumber: '12345678901A' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if lendAmount exceeds totalAmount', async () => {
      const res = await request(app)
        .post('/api/v1/lends')
        .set(authHeader())
        .send({ ...validBody, lendAmount: 60000, totalAmount: 50000 });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if endDate is in the past', async () => {
      const res = await request(app)
        .post('/api/v1/lends')
        .set(authHeader())
        .send({ ...validBody, endDate: '2020-01-01' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if required fields are missing', async () => {
      const res = await request(app)
        .post('/api/v1/lends')
        .set(authHeader())
        .send({});

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // ─── GET /lends ──────────────────────────────────────────────────────────────

  describe('GET /api/v1/lends', () => {
    it('should return 200 with lends list', async () => {
      lendRepo.findAll.mockResolvedValue([mockLend]);

      const res = await request(app).get('/api/v1/lends').set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.lends).toHaveLength(1);
    });

    it('should return 200 with empty array when no lends', async () => {
      lendRepo.findAll.mockResolvedValue([]);

      const res = await request(app).get('/api/v1/lends').set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.data.lends).toHaveLength(0);
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get('/api/v1/lends');
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ─── GET /lends/:id ──────────────────────────────────────────────────────────

  describe('GET /api/v1/lends/:id', () => {
    it('should return 200 with lend', async () => {
      lendRepo.findById.mockResolvedValue(mockLend);

      const res = await request(app)
        .get(`/api/v1/lends/${mockLend._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.lend.name).toBe('Murugan Paints');
    });

    it('should return 404 if lend not found', async () => {
      lendRepo.findById.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/lends/${mockLend._id}`)
        .set(authHeader());

      expect(res.statusCode).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 for invalid mongo ID', async () => {
      const res = await request(app)
        .get('/api/v1/lends/not-a-valid-id')
        .set(authHeader());

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get(`/api/v1/lends/${mockLend._id}`);
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });
});
