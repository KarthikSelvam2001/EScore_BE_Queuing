require('dotenv').config();
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const isStandalone = require.main === module;
const Permission = require('../models/permission.model');
const Role = require('../models/role.model');
const User = require('../models/user.model');
const Shop = require('../models/shop.model');
const AuditLog = require('../models/auditLog.model');
const Customer = require('../models/customer.model');
const Lend = require('../models/lend.model');
const { PERMISSIONS, ROLES } = require('../utils/constants');

const SEEDER_IP = 'seeder';

const DEFAULT_ROLES = [
  { roleName: 'Super Admin',  roleCode: ROLES.SUPER_ADMIN, description: 'Full system access',       isSystemRole: true },
  { roleName: 'Admin',        roleCode: ROLES.ADMIN,       description: 'Administrative access',     isSystemRole: true },
  { roleName: 'Staff',        roleCode: ROLES.STAFF,       description: 'Manages shop owners',       isSystemRole: true },
  { roleName: 'Shop Owner',   roleCode: ROLES.SHOP_OWNER,  description: 'Manages shop operations',   isSystemRole: true },
  { roleName: 'User',         roleCode: ROLES.USER,        description: 'Standard user access',      isSystemRole: true },
];

const ROLE_PERMISSION_MAP = {
  [ROLES.ADMIN]: [
    'shop.create', 'shop.read', 'shop.update', 'shop.delete',
    'user.create', 'user.read', 'user.update', 'user.delete',
    'role.read', 'permission.read',
    'lend.create', 'lend.read', 'lend.update', 'lend.delete',
    'customer.create', 'customer.read', 'customer.update', 'customer.delete',
    'credit_score.read', 'dashboard.read', 'report.read',
  ],
  [ROLES.STAFF]: [
    'shop.create', 'shop.read', 'shop.update',
    'user.create', 'user.read', 'user.update',
    'lend.read', 'customer.read',
    'dashboard.read', 'report.read',
  ],
  [ROLES.SHOP_OWNER]: [
    'shop.read',
    'lend.create', 'lend.read', 'lend.update',
    'customer.create', 'customer.read', 'customer.update',
    'credit_score.read', 'dashboard.read', 'report.read',
  ],
  [ROLES.USER]: ['shop.read', 'user.read'],
};

const SAMPLE_SHOPS = [
  {
    name: 'ColorCraft Paints',
    personName: 'Selvam Paints',
    aadhaarNumber: '123456789012',
    mobileNumbers: [
      { number: '+11000000001', isPrimary: true },
      { number: '+11000000002', isPrimary: false },
    ],
    addresses: [{ address: '12 Pigment Lane', pincode: '600001', city: 'Chennai', state: 'Tamil Nadu' }],
    hasGst: true,
    gstNumber: 'GST123456789',
    status: 'active',
  },
  {
    name: 'PrimePlus Dealers',
    personName: 'Kavitha Dealers',
    aadhaarNumber: '987654321098',
    mobileNumbers: [{ number: '+11000000003', isPrimary: true }],
    addresses: [{ address: '88 Coating Blvd', pincode: '641001', city: 'Coimbatore', state: 'Tamil Nadu' }],
    hasGst: false,
    status: 'active',
  },
];

const SAMPLE_USERS = [
  {
    roleCode: ROLES.ADMIN, shopIndex: 0,
    user: { name: 'Arjun Venkatesh', aadhaarNumber: '111122223333', mobileNumbers: [{ number: '+11000000020', isPrimary: true }], addresses: [{ address: '10 Admin St', pincode: '600002', city: 'Chennai', state: 'Tamil Nadu' }], password: 'Admin@123' },
  },
  {
    roleCode: ROLES.ADMIN, shopIndex: 1,
    user: { name: 'Priya Nataraj', aadhaarNumber: '444455556666', mobileNumbers: [{ number: '+11000000021', isPrimary: true }], addresses: [{ address: '20 Admin Rd', pincode: '641002', city: 'Coimbatore', state: 'Tamil Nadu' }], password: 'Admin@123' },
  },
  {
    roleCode: ROLES.STAFF, shopIndex: 0,
    user: { name: 'Rajan Krishnamurthy', aadhaarNumber: '777788889999', mobileNumbers: [{ number: '+11000000010', isPrimary: true }], addresses: [{ address: '5 Staff Lane', pincode: '600003', city: 'Chennai', state: 'Tamil Nadu' }], password: 'Staff@123' },
  },
  {
    roleCode: ROLES.STAFF, shopIndex: 1,
    user: { name: 'Meena Subramaniam', aadhaarNumber: '000011112222', mobileNumbers: [{ number: '+11000000011', isPrimary: true }], addresses: [{ address: '15 Staff Ave', pincode: '641003', city: 'Coimbatore', state: 'Tamil Nadu' }], password: 'Staff@123' },
  },
  {
    roleCode: ROLES.SHOP_OWNER, shopIndex: 0,
    user: { name: 'Selvam Kumar', aadhaarNumber: '333344445555', mobileNumbers: [{ number: '+11000000030', isPrimary: true }], addresses: [{ address: '12 Pigment Lane', pincode: '600001', city: 'Chennai', state: 'Tamil Nadu' }], password: 'ShopOwner@123' },
  },
  {
    roleCode: ROLES.SHOP_OWNER, shopIndex: 1,
    user: { name: 'Kavitha Raj', aadhaarNumber: '666677778888', mobileNumbers: [{ number: '+11000000031', isPrimary: true }], addresses: [{ address: '88 Coating Blvd', pincode: '641001', city: 'Coimbatore', state: 'Tamil Nadu' }], password: 'ShopOwner@123' },
  },
  {
    roleCode: ROLES.USER, shopIndex: 0,
    user: { name: 'Dinesh Kumar', aadhaarNumber: '999900001111', mobileNumbers: [{ number: '+11000000040', isPrimary: true }], addresses: [], password: 'User@123' },
  },
  {
    roleCode: ROLES.USER, shopIndex: 1,
    user: { name: 'Lakshmi Raj', aadhaarNumber: '222233334444', mobileNumbers: [{ number: '+11000000041', isPrimary: true }], addresses: [], password: 'User@123' },
  },
];

const audit = (userId, action, module, newData, oldData = null) =>
  AuditLog.create({ userId, action, module, oldData, newData, ipAddress: SEEDER_IP });

const runSeed = async () => {
  // ── 0. Drop stale indexes & clear all collections ─────────────────────────────
  console.log('\nClearing database...');
  try {
    // Drop old indexes that no longer match the new schema
    const db = mongoose.connection.db;
    const orgCollection = db.collection('shops');
    const existingIndexes = await orgCollection.indexes();
    for (const idx of existingIndexes) {
      if (idx.name !== '_id_') {
        await orgCollection.dropIndex(idx.name).catch(() => {});
      }
    }
  } catch (_) {}

  await Promise.all([
    Permission.deleteMany({}),
    Role.deleteMany({}),
    User.deleteMany({}),
    mongoose.connection.db.collection('shops').deleteMany({}),
    AuditLog.deleteMany({}),
    Customer.deleteMany({}),
    Lend.deleteMany({}),
  ]);
  console.log('  All collections cleared + stale indexes dropped');

  // ── 1. Permissions ────────────────────────────────────────────────────────────
  console.log('\nSeeding permissions...');
  // Build docs with permissionCode pre-set (bypasses pre('save') which doesn't fire on insertMany)
  const permDocs = PERMISSIONS.DEFAULTS.map((p) => ({
    module: p.module,
    action: p.action,
    description: p.description,
    permissionCode: `${p.module}.${p.action}`,
  }));

  // Use create() one-by-one to trigger pre('save') hooks reliably, or just insert raw
  await Permission.collection.insertMany(permDocs);
  const allPermissions = await Permission.find();
  const permByCode = Object.fromEntries(allPermissions.map((p) => [p.permissionCode, p]));
  console.log(`  ${allPermissions.length} permissions seeded`);

  // ── 2. Roles ──────────────────────────────────────────────────────────────────
  console.log('\nSeeding roles...');
  await Role.insertMany(DEFAULT_ROLES);
  const allRoles = await Role.find();
  const roleByCode = Object.fromEntries(allRoles.map((r) => [r.roleCode, r]));
  console.log(`  ${allRoles.length} roles seeded`);

  // ── 3. Assign all permissions to Super Admin ──────────────────────────────────
  const allPermIds = allPermissions.map((p) => p._id);
  await Role.findOneAndUpdate({ roleCode: ROLES.SUPER_ADMIN }, { permissions: allPermIds });
  console.log(`  SUPER_ADMIN: ${allPermIds.length} permissions assigned`);

  // ── 4. Assign permissions to other roles ──────────────────────────────────────
  for (const [roleCode, codes] of Object.entries(ROLE_PERMISSION_MAP)) {
    const role = roleByCode[roleCode];
    if (!role) continue;
    const ids = codes.map((c) => permByCode[c]?._id).filter(Boolean);
    await Role.findByIdAndUpdate(role._id, { permissions: ids });
    console.log(`  ${roleCode}: ${ids.length} permissions assigned`);
  }

  // ── 5. Super Admin user ───────────────────────────────────────────────────────
  console.log('\nSeeding Super Admin user...');
  const superAdmin = await User.create({
    name: 'Super Admin',
    mobileNumbers: [{ number: '+10000000000', isPrimary: true }],
    password: 'SuperAdmin@123',
    roleId: roleByCode[ROLES.SUPER_ADMIN]._id,
    isActive: true,
  });
  await audit(superAdmin._id, 'create', 'user', superAdmin.toSafeObject());
  console.log('  Super Admin  |  mobile: +10000000000  |  password: SuperAdmin@123');

  // ── 6. Sample shops ───────────────────────────────────────────────────────────
  console.log('\nSeeding sample shops...');
  const shops = [];
  for (const shopData of SAMPLE_SHOPS) {
    const shop = await Shop.create(shopData);
    await audit(superAdmin._id, 'create', 'shop', shop.toObject());
    console.log(`  Created shop: ${shop.name}`);
    shops.push(shop);
  }

  // ── 7. Sample users ───────────────────────────────────────────────────────────
  console.log('\nSeeding sample users...');
  for (const entry of SAMPLE_USERS) {
    const { roleCode, shopIndex, user: userData } = entry;
    const role = roleByCode[roleCode];
    const shop = shops[shopIndex];
    const created = await User.create({
      ...userData,
      roleId: role._id,
      shopId: shop._id,
    });
    await audit(superAdmin._id, 'create', 'user', created.toSafeObject());
    console.log(`  [${roleCode}] ${created.name}  |  mobile: ${userData.mobileNumbers[0].number}  |  password: ${userData.password}`);
  }

  console.log('\n✓ Seeding complete\n');
  logger.info('Seeding complete ✓');
};

if (isStandalone) {
  mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => runSeed())
    .then(() => mongoose.disconnect())
    .catch((err) => {
      console.error('Seeder failed:', err.message);
      process.exit(1);
    });
}

module.exports = runSeed;
