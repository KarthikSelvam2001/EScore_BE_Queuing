require('dotenv').config();
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const isStandalone = require.main === module;
const Permission = require('../models/permission.model');
const Role = require('../models/role.model');
const User = require('../models/user.model');
const AuditLog = require('../models/auditLog.model');
const { PERMISSIONS, ROLES } = require('../utils/constants');

const SEEDER_IP = 'seeder';

const DEFAULT_ROLES = [
  { roleName: 'Super Admin', roleCode: ROLES.SUPER_ADMIN, description: 'Full system access',     isSystemRole: true },
  { roleName: 'Admin',       roleCode: ROLES.ADMIN,       description: 'Administrative access',   isSystemRole: true },
  { roleName: 'Staff',       roleCode: ROLES.STAFF,       description: 'Manages shop owners',     isSystemRole: true },
  { roleName: 'Shop Owner',  roleCode: ROLES.SHOP_OWNER,  description: 'Manages shop operations', isSystemRole: true },
  { roleName: 'User',        roleCode: ROLES.USER,        description: 'Standard user access',    isSystemRole: true },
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

const runSeed = async () => {
  // ── 0. Clear only seed-managed collections ────────────────────────────────
  console.log('\nClearing collections...');
  await Promise.all([
    Permission.deleteMany({}),
    Role.deleteMany({}),
    User.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
  console.log('  Cleared: permissions, roles, users, audit_logs');

  // ── 1. Permissions ────────────────────────────────────────────────────────
  console.log('\nSeeding permissions...');
  const permDocs = PERMISSIONS.DEFAULTS.map((p) => ({
    module: p.module,
    action: p.action,
    description: p.description,
    permissionCode: `${p.module}.${p.action}`,
  }));
  await Permission.collection.insertMany(permDocs);
  const allPermissions = await Permission.find();
  const permByCode = Object.fromEntries(allPermissions.map((p) => [p.permissionCode, p]));
  console.log(`  ${allPermissions.length} permissions seeded`);

  // ── 2. Roles ──────────────────────────────────────────────────────────────
  console.log('\nSeeding roles...');
  await Role.insertMany(DEFAULT_ROLES);
  const allRoles = await Role.find();
  const roleByCode = Object.fromEntries(allRoles.map((r) => [r.roleCode, r]));
  console.log(`  ${allRoles.length} roles seeded`);

  // ── 3. Assign all permissions to SUPER_ADMIN ──────────────────────────────
  const allPermIds = allPermissions.map((p) => p._id);
  await Role.findOneAndUpdate({ roleCode: ROLES.SUPER_ADMIN }, { permissions: allPermIds });
  console.log(`  SUPER_ADMIN: ${allPermIds.length} permissions assigned`);

  // ── 4. Assign permissions to other roles ──────────────────────────────────
  for (const [roleCode, codes] of Object.entries(ROLE_PERMISSION_MAP)) {
    const role = roleByCode[roleCode];
    if (!role) continue;
    const ids = codes.map((c) => permByCode[c]?._id).filter(Boolean);
    await Role.findByIdAndUpdate(role._id, { permissions: ids });
    console.log(`  ${roleCode}: ${ids.length} permissions assigned`);
  }

  // ── 5. Super Admin user ───────────────────────────────────────────────────
  console.log('\nSeeding Super Admin user...');
  const superAdmin = await User.create({
    name: 'Super Admin',
    mobileNumbers: [{ number: '0000000000', isPrimary: true }],
    password: 'SuperAdmin@123',
    roleId: roleByCode[ROLES.SUPER_ADMIN]._id,
    isActive: true,
  });
  await AuditLog.create({
    userId: superAdmin._id,
    action: 'create',
    module: 'user',
    newData: superAdmin.toSafeObject(),
    ipAddress: SEEDER_IP,
  });
  console.log('  Super Admin  |  mobile: 0000000000  |  password: SuperAdmin@123');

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
