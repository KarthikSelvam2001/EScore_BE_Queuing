const request = require('supertest');
const app = require('../app');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));
jest.mock('../src/repositories/auditLog.repository', () => ({
  create: jest.fn().mockResolvedValue(true),
}));

// ── Mock repos ────────────────────────────────────────────────────────────────

jest.mock('../src/repositories/user.repository', () => ({
  findById: jest.fn(),
  findByPrimaryMobile: jest.fn(),
  findAll: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  updateStatus: jest.fn(),
  softDeleteById: jest.fn(),
  updateSettings: jest.fn(),
  findUserIdsByCreatorAndRole: jest.fn(),
  findUserIdsByCreator: jest.fn(),
}));

jest.mock('../src/repositories/userShop.repository', () => ({
  findShopIdsByUserId: jest.fn(),
  findByShopId: jest.fn(),
}));

jest.mock('../src/repositories/lend.repository', () => ({
  findDistinctCustomerIdsByCreator: jest.fn().mockResolvedValue([]),
}));

jest.mock('../src/repositories/customer.repository', () => ({
  findAll: jest.fn().mockResolvedValue([]),
}));

jest.mock('../src/repositories/role.repository', () => ({
  findByCode: jest.fn().mockResolvedValue({ _id: '64f000000000000000000020', roleCode: 'STAFF' }),
}));

const userRepo = require('../src/repositories/user.repository');
const userShopRepo = require('../src/repositories/userShop.repository');
const roleRepo = require('../src/repositories/role.repository');

// ── Shared mock data ──────────────────────────────────────────────────────────

const SUPER_ADMIN_ID = '64f000000000000000000001';
const ADMIN_ID       = '64f000000000000000000002';
const STAFF_ID       = '64f000000000000000000003';
const SHOP_OWNER_ID  = '64f000000000000000000004';
const SHOP_ID        = '64f000000000000000000010';
const ROLE_ID        = '64f000000000000000000020';

const makeRole = (roleCode) => ({
  _id: ROLE_ID,
  roleCode,
  roleName: roleCode,
  isActive: true,
  permissions: [
    { permissionCode: 'user.create' },
    { permissionCode: 'user.read' },
    { permissionCode: 'user.update' },
    { permissionCode: 'user.delete' },
  ],
});

const makeUser = (id, roleCode, extra = {}) => ({
  _id: id,
  name: 'Test User',
  mobileNumbers: [{ number: '9999999999', isPrimary: true }],
  isActive: true,
  roleId: makeRole(roleCode),
  createdBy: null,
  settings: { isDark: false, fontFamily: 'Inter', fontSize: 14, colorCode: '#25D366', brightness: 100, isDefault: true },
  toSafeObject() {
    return { _id: this._id, name: this.name, mobileNumbers: this.mobileNumbers, role: { roleCode }, createdBy: this.createdBy, isActive: this.isActive, settings: this.settings };
  },
  ...extra,
});

const getToken = (userId, roleCode) =>
  jwt.sign({ sub: userId, roleCode }, process.env.JWT_SECRET || 'test_secret');

const auth = (userId, roleCode) => ({ Authorization: `Bearer ${getToken(userId, roleCode)}` });

// ── POST /users ───────────────────────────────────────────────────────────────

describe('POST /api/v1/users', () => {
  const validBody = {
    name: 'New Staff',
    mobileNumbers: [{ number: '8888888888', isPrimary: true }],
    roleCode: 'STAFF',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    userShopRepo.findShopIdsByUserId.mockResolvedValue([]);
    userShopRepo.findByShopId.mockResolvedValue([]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);
  });

  it('201 — SUPER_ADMIN creates ADMIN', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);
    userRepo.findByPrimaryMobile.mockResolvedValue(null);
    userRepo.create.mockResolvedValue(makeUser(ADMIN_ID, 'ADMIN'));

    const res = await request(app)
      .post('/api/v1/users')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'))
      .send({ ...validBody, roleCode: 'ADMIN' });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.message).toBe('User created successfully');
  });

  it('201 — ADMIN creates STAFF', async () => {
    const admin = makeUser(ADMIN_ID, 'ADMIN');
    userRepo.findById.mockResolvedValue(admin);
    userRepo.findByPrimaryMobile.mockResolvedValue(null);
    userRepo.create.mockResolvedValue(makeUser(STAFF_ID, 'STAFF'));

    const res = await request(app)
      .post('/api/v1/users')
      .set(auth(ADMIN_ID, 'ADMIN'))
      .send(validBody);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('201 — STAFF creates SHOP_OWNER', async () => {
    const staff = makeUser(STAFF_ID, 'STAFF');
    userRepo.findById.mockResolvedValue(staff);
    userRepo.findByPrimaryMobile.mockResolvedValue(null);
    userRepo.create.mockResolvedValue(makeUser(SHOP_OWNER_ID, 'SHOP_OWNER'));

    const res = await request(app)
      .post('/api/v1/users')
      .set(auth(STAFF_ID, 'STAFF'))
      .send({ ...validBody, roleCode: 'SHOP_OWNER' });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('403 — ADMIN cannot create ADMIN', async () => {
    const admin = makeUser(ADMIN_ID, 'ADMIN');
    userRepo.findById.mockResolvedValue(admin);

    const res = await request(app)
      .post('/api/v1/users')
      .set(auth(ADMIN_ID, 'ADMIN'))
      .send({ ...validBody, roleCode: 'ADMIN' });

    expect(res.statusCode).toBe(403);
  });

  it('403 — STAFF cannot create ADMIN', async () => {
    const staff = makeUser(STAFF_ID, 'STAFF');
    userRepo.findById.mockResolvedValue(staff);

    const res = await request(app)
      .post('/api/v1/users')
      .set(auth(STAFF_ID, 'STAFF'))
      .send({ ...validBody, roleCode: 'ADMIN' });

    expect(res.statusCode).toBe(403);
  });

  it('409 — duplicate mobile number', async () => {
    const admin = makeUser(ADMIN_ID, 'ADMIN');
    userRepo.findById.mockResolvedValue(admin);
    userRepo.findByPrimaryMobile.mockResolvedValue(makeUser(STAFF_ID, 'STAFF'));

    const res = await request(app)
      .post('/api/v1/users')
      .set(auth(ADMIN_ID, 'ADMIN'))
      .send(validBody);

    expect(res.statusCode).toBe(409);
  });

  it('401 — no token', async () => {
    const res = await request(app).post('/api/v1/users').send(validBody);
    expect(res.statusCode).toBe(401);
  });

  it('400 — missing name', async () => {
    const admin = makeUser(ADMIN_ID, 'ADMIN');
    userRepo.findById.mockResolvedValue(admin);

    const res = await request(app)
      .post('/api/v1/users')
      .set(auth(ADMIN_ID, 'ADMIN'))
      .send({ mobileNumbers: [{ number: '8888888888', isPrimary: true }] });

    expect(res.statusCode).toBe(400);
  });

  it('createdBy is set from token user id', async () => {
    const admin = makeUser(ADMIN_ID, 'ADMIN');
    userRepo.findById.mockResolvedValue(admin);
    userRepo.findByPrimaryMobile.mockResolvedValue(null);

    let capturedData;
    userRepo.create.mockImplementation((data) => {
      capturedData = data;
      return Promise.resolve(makeUser(STAFF_ID, 'STAFF'));
    });

    await request(app)
      .post('/api/v1/users')
      .set(auth(ADMIN_ID, 'ADMIN'))
      .send(validBody);

    expect(capturedData.createdBy.toString()).toBe(ADMIN_ID);
  });
});

// ── GET /users ────────────────────────────────────────────────────────────────

describe('GET /api/v1/users', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userShopRepo.findShopIdsByUserId.mockResolvedValue([]);
    userShopRepo.findByShopId.mockResolvedValue([]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);
    userRepo.findUserIdsByCreator.mockResolvedValue([]);
  });

  it('200 — SUPER_ADMIN gets all users', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);
    userRepo.findAll.mockResolvedValue([superAdmin, makeUser(ADMIN_ID, 'ADMIN')]);

    const res = await request(app)
      .get('/api/v1/users')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.users).toHaveLength(2);
  });

  it('200 — ADMIN scoped to their shop users', async () => {
    const admin = makeUser(ADMIN_ID, 'ADMIN');
    const staffUser = makeUser(STAFF_ID, 'STAFF');
    userRepo.findById.mockResolvedValue(admin);
    userShopRepo.findShopIdsByUserId.mockResolvedValue([SHOP_ID]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);
    userShopRepo.findByShopId.mockResolvedValue([{ userId: { _id: STAFF_ID, toString: () => STAFF_ID } }]);
    userRepo.findAll.mockResolvedValue([staffUser]);

    const res = await request(app)
      .get('/api/v1/users')
      .set(auth(ADMIN_ID, 'ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('200 — filter by roleCode=STAFF', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);
    roleRepo.findByCode.mockResolvedValue({ _id: ROLE_ID, roleCode: 'STAFF' });
    userRepo.findAll.mockResolvedValue([makeUser(STAFF_ID, 'STAFF')]);

    const res = await request(app)
      .get('/api/v1/users?roleCode=STAFF')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(roleRepo.findByCode).toHaveBeenCalledWith('STAFF');
  });

  it('200 — returns [] for unknown roleCode', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);
    roleRepo.findByCode.mockResolvedValue(null);

    const res = await request(app)
      .get('/api/v1/users?roleCode=UNKNOWN')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.users).toHaveLength(0);
  });

  it('200 — filter by createdBy', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);
    userRepo.findAll.mockResolvedValue([makeUser(STAFF_ID, 'STAFF')]);

    const res = await request(app)
      .get(`/api/v1/users?createdBy=${ADMIN_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    // verify filter was passed with createdBy
    const callArg = userRepo.findAll.mock.calls[0][0];
    expect(callArg.createdBy).toBe(ADMIN_ID);
  });

  it('200 — isActive=false returns inactive users', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);
    userRepo.findAll.mockResolvedValue([]);

    const res = await request(app)
      .get('/api/v1/users?isActive=false')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    const callArg = userRepo.findAll.mock.calls[0][0];
    expect(callArg.isActive).toBe(false);
  });

  it('200 — isActive=all applies no isActive filter', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);
    userRepo.findAll.mockResolvedValue([]);

    await request(app)
      .get('/api/v1/users?isActive=all')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    const callArg = userRepo.findAll.mock.calls[0][0];
    expect(callArg.isActive).toBeUndefined();
  });

  it('401 — no token', async () => {
    const res = await request(app).get('/api/v1/users');
    expect(res.statusCode).toBe(401);
  });
});

// ── GET /users/:id ────────────────────────────────────────────────────────────

describe('GET /api/v1/users/:id', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userShopRepo.findShopIdsByUserId.mockResolvedValue([SHOP_ID]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);
  });

  it('200 — SUPER_ADMIN gets any user', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    const target = makeUser(STAFF_ID, 'STAFF');
    userRepo.findById.mockResolvedValueOnce(superAdmin).mockResolvedValueOnce(target);

    const res = await request(app)
      .get(`/api/v1/users/${STAFF_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user._id).toBe(STAFF_ID);
  });

  it('404 — user not found', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValueOnce(superAdmin).mockResolvedValueOnce(null);

    const res = await request(app)
      .get(`/api/v1/users/${STAFF_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(404);
  });

  it('403 — ADMIN cannot access out-of-scope user', async () => {
    const admin = makeUser(ADMIN_ID, 'ADMIN');
    const target = makeUser(STAFF_ID, 'STAFF');
    userRepo.findById.mockResolvedValueOnce(admin).mockResolvedValueOnce(target);
    // admin mapped to SHOP_ID, target mapped to different shop
    userShopRepo.findShopIdsByUserId
      .mockResolvedValueOnce([SHOP_ID])           // admin's shops
      .mockResolvedValueOnce([])                  // staff's created users
      .mockResolvedValueOnce(['64faaa000000000000000099']); // target's shops — no overlap

    const res = await request(app)
      .get(`/api/v1/users/${STAFF_ID}`)
      .set(auth(ADMIN_ID, 'ADMIN'));

    expect(res.statusCode).toBe(403);
  });

  it('400 — invalid mongo id', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);

    const res = await request(app)
      .get('/api/v1/users/not-valid-id')
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(400);
  });

  it('401 — no token', async () => {
    const res = await request(app).get(`/api/v1/users/${STAFF_ID}`);
    expect(res.statusCode).toBe(401);
  });
});

// ── PUT /users/:id ────────────────────────────────────────────────────────────

describe('PUT /api/v1/users/:id', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userShopRepo.findShopIdsByUserId.mockResolvedValue([SHOP_ID]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);
  });

  it('200 — SUPER_ADMIN updates user', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    const target = makeUser(STAFF_ID, 'STAFF');
    const updated = makeUser(STAFF_ID, 'STAFF', { name: 'Updated Name' });
    userRepo.findById.mockResolvedValueOnce(superAdmin)
      .mockResolvedValueOnce(target)
      .mockResolvedValueOnce(target);
    userRepo.updateById.mockResolvedValue(updated);

    const res = await request(app)
      .put(`/api/v1/users/${STAFF_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'))
      .send({ name: 'Updated Name' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('404 — user not found', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValueOnce(superAdmin).mockResolvedValueOnce(null);

    const res = await request(app)
      .put(`/api/v1/users/${STAFF_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'))
      .send({ name: 'Updated' });

    expect(res.statusCode).toBe(404);
  });

  it('401 — no token', async () => {
    const res = await request(app).put(`/api/v1/users/${STAFF_ID}`).send({ name: 'X' });
    expect(res.statusCode).toBe(401);
  });
});

// ── PATCH /users/:id/status ───────────────────────────────────────────────────

describe('PATCH /api/v1/users/:id/status', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userShopRepo.findShopIdsByUserId.mockResolvedValue([SHOP_ID]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);
  });

  it('200 — deactivate user', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    const target = makeUser(STAFF_ID, 'STAFF');
    const updated = makeUser(STAFF_ID, 'STAFF', { isActive: false });
    userRepo.findById.mockResolvedValueOnce(superAdmin)
      .mockResolvedValueOnce(target)
      .mockResolvedValueOnce(target);
    userRepo.updateStatus.mockResolvedValue(updated);

    const res = await request(app)
      .patch(`/api/v1/users/${STAFF_ID}/status`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'))
      .send({ isActive: false });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.message).toBe('User deactivated successfully');
  });

  it('200 — activate user', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    const target = makeUser(STAFF_ID, 'STAFF', { isActive: false });
    const updated = makeUser(STAFF_ID, 'STAFF', { isActive: true });
    userRepo.findById.mockResolvedValueOnce(superAdmin)
      .mockResolvedValueOnce(target)
      .mockResolvedValueOnce(target);
    userRepo.updateStatus.mockResolvedValue(updated);

    const res = await request(app)
      .patch(`/api/v1/users/${STAFF_ID}/status`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'))
      .send({ isActive: true });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.message).toBe('User activated successfully');
  });

  it('400 — missing isActive', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValue(superAdmin);

    const res = await request(app)
      .patch(`/api/v1/users/${STAFF_ID}/status`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'))
      .send({});

    expect(res.statusCode).toBe(400);
  });
});

// ── PATCH /users/settings ─────────────────────────────────────────────────────

describe('PATCH /api/v1/users/settings', () => {
  beforeEach(() => jest.clearAllMocks());

  it('200 — updates settings', async () => {
    const user = makeUser(ADMIN_ID, 'ADMIN');
    const updated = makeUser(ADMIN_ID, 'ADMIN', { settings: { isDark: true, fontFamily: 'Inter', fontSize: 14, colorCode: '#25D366', brightness: 100, isDefault: false } });
    userRepo.findById.mockResolvedValue(user);
    userRepo.updateSettings.mockResolvedValue(updated);

    const res = await request(app)
      .patch('/api/v1/users/settings')
      .set(auth(ADMIN_ID, 'ADMIN'))
      .send({ isDark: true });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('400 — empty settings body', async () => {
    const user = makeUser(ADMIN_ID, 'ADMIN');
    userRepo.findById.mockResolvedValue(user);

    const res = await request(app)
      .patch('/api/v1/users/settings')
      .set(auth(ADMIN_ID, 'ADMIN'))
      .send({});

    expect(res.statusCode).toBe(400);
  });

  it('401 — no token', async () => {
    const res = await request(app).patch('/api/v1/users/settings').send({ isDark: true });
    expect(res.statusCode).toBe(401);
  });
});

// ── DELETE /users/:id ─────────────────────────────────────────────────────────

describe('DELETE /api/v1/users/:id', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userShopRepo.findShopIdsByUserId.mockResolvedValue([SHOP_ID]);
    userRepo.findUserIdsByCreatorAndRole.mockResolvedValue([]);
  });

  it('200 — SUPER_ADMIN deletes user', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    const target = makeUser(STAFF_ID, 'STAFF');
    userRepo.findById.mockResolvedValueOnce(superAdmin)
      .mockResolvedValueOnce(target)
      .mockResolvedValueOnce(target);
    userRepo.softDeleteById.mockResolvedValue(true);

    const res = await request(app)
      .delete(`/api/v1/users/${STAFF_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.message).toBe('User deleted successfully');
  });

  it('404 — user not found', async () => {
    const superAdmin = makeUser(SUPER_ADMIN_ID, 'SUPER_ADMIN');
    userRepo.findById.mockResolvedValueOnce(superAdmin).mockResolvedValueOnce(null);

    const res = await request(app)
      .delete(`/api/v1/users/${STAFF_ID}`)
      .set(auth(SUPER_ADMIN_ID, 'SUPER_ADMIN'));

    expect(res.statusCode).toBe(404);
  });

  it('401 — no token', async () => {
    const res = await request(app).delete(`/api/v1/users/${STAFF_ID}`);
    expect(res.statusCode).toBe(401);
  });
});
