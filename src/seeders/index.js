require('dotenv').config();
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const isStandalone = require.main === module;
const Permission = require('../models/permission.model');
const Role = require('../models/role.model');
const User = require('../models/user.model');
const AuditLog = require('../models/auditLog.model');
const { PERMISSIONS, ROLES, AUTH } = require('../utils/constants');

const SEEDER_IP = 'seeder';

const DEFAULT_ROLES = [
  { roleName: 'Super Admin', roleCode: ROLES.SUPER_ADMIN, description: 'Full system access — all permissions',                                          isSystemRole: true },
  { roleName: 'Admin',       roleCode: ROLES.ADMIN,       description: 'Manages shops, staff, shop owners, lends, customers and audit logs',            isSystemRole: true },
  { roleName: 'Staff',       roleCode: ROLES.STAFF,       description: 'Create/read/edit shops, manage users under their shop, read lends and customers', isSystemRole: true },
  { roleName: 'Shop Owner',  roleCode: ROLES.SHOP_OWNER,  description: 'Creates and manages lends for customers, views credit scores',                  isSystemRole: true },
  { roleName: 'User',        roleCode: ROLES.USER,        description: 'Read-only access to own lends and credit score',                               isSystemRole: true },
];

const ROLE_PERMISSION_MAP = {
  // ADMIN — full shop & user management, all lend/customer ops, masters read, audit logs
  [ROLES.ADMIN]: [
    'shop.create', 'shop.read', 'shop.update', 'shop.delete',
    'user.create', 'user.read', 'user.update', 'user.delete',
    'role.read', 'permission.read',
    'lend.read', 'lend.update', 'lend.delete',
    'customer.create', 'customer.read', 'customer.update', 'customer.delete',
    'credit_score.read', 'dashboard.read', 'report.read',
  ],
  // STAFF — create/read/edit shops, manage users under their shop, read lends & customers
  [ROLES.STAFF]: [
    'shop.create', 'shop.read', 'shop.update',
    'user.create', 'user.read', 'user.update',
    'role.read', 'permission.read',
    'lend.read',
    'credit_score.read',
    'customer.read',
    'dashboard.read', 'report.read',
  ],
  // SHOP_OWNER — manage lends for their customers, credit score
  [ROLES.SHOP_OWNER]: [
    'shop.read',
    'lend.create', 'lend.read', 'lend.update',
    'customer.create', 'customer.read', 'customer.update',
    'credit_score.read', 'dashboard.read',
  ],
  // USER — read-only access to their own lends and credit score
  [ROLES.USER]: [
    'lend.read',
    'credit_score.read',
    'dashboard.read',
  ],
};

const runSeed = async () => {
  const summary = { permissions: { total: 0, created: [], skipped: [] }, roles: { created: [], skipped: [], assigned: [] }, superAdmin: {} };

  // ── 1. Permissions — insert only if not exists ────────────────────────────
  const permDocs = PERMISSIONS.DEFAULTS.map((p) => ({
    module: p.module,
    action: p.action,
    description: p.description,
    permissionCode: `${p.module}.${p.action}`,
  }));

  const permCreated = [];
  const permSkipped = [];
  for (const p of permDocs) {
    const exists = await Permission.findOne({ permissionCode: p.permissionCode });
    if (!exists) { await Permission.create(p); permCreated.push(p.permissionCode); }
    else permSkipped.push(p.permissionCode);
  }
  logger.info(`[1] Permissions — created: [${permCreated.join(', ') || 'none'}] | skipped: [${permSkipped.join(', ') || 'none'}]`);

  const allPermissions = await Permission.find();
  const permByCode = Object.fromEntries(allPermissions.map((p) => [p.permissionCode, p]));
  summary.permissions = { total: allPermissions.length, created: permCreated, skipped: permSkipped };

  // ── 2. Roles — insert only if not exists ─────────────────────────────────
  const roleCreated = [];
  const roleSkipped = [];
  for (const r of DEFAULT_ROLES) {
    const exists = await Role.findOne({ roleCode: r.roleCode });
    if (!exists) { await Role.create(r); roleCreated.push(r.roleCode); }
    else roleSkipped.push(r.roleCode);
  }
  logger.info(`[2] Roles     — created: [${roleCreated.join(', ') || 'none'}] | skipped: [${roleSkipped.join(', ') || 'none'}]`);
  summary.roles.created = roleCreated;
  summary.roles.skipped = roleSkipped;

  const allRoles = await Role.find();
  const roleByCode = Object.fromEntries(allRoles.map((r) => [r.roleCode, r]));

  // ── 3. Assign all permissions to SUPER_ADMIN ──────────────────────────────
  const allPermIds = allPermissions.map((p) => p._id);
  const allPermCodes = allPermissions.map((p) => p.permissionCode);
  await Role.findOneAndUpdate({ roleCode: ROLES.SUPER_ADMIN }, { permissions: allPermIds });
  logger.info(`[3] SUPER_ADMIN permissions synced — ${allPermCodes.length} assigned: [${allPermCodes.join(', ')}]`);
  summary.roles.assigned.unshift({ roleCode: ROLES.SUPER_ADMIN, permissionsAssigned: allPermCodes });

  // ── 4. Assign permissions to other roles ──────────────────────────────────
  for (const [roleCode, codes] of Object.entries(ROLE_PERMISSION_MAP)) {
    const role = roleByCode[roleCode];
    if (!role) continue;
    const ids = codes.map((c) => permByCode[c]?._id).filter(Boolean);
    await Role.findByIdAndUpdate(role._id, { permissions: ids });
    logger.info(`[4] ${roleCode.padEnd(12)} permissions synced — ${ids.length} assigned: [${codes.join(', ')}]`);
    summary.roles.assigned.push({ roleCode, permissionsAssigned: codes });
  }

  // ── 5. Super Admin user ───────────────────────────────────────────────────
  let superAdmin = await User.findOne({ 'mobileNumbers': { $elemMatch: { number: '0000000000', isPrimary: true } } });
  if (!superAdmin) {
    superAdmin = await User.create({
      name: 'Super Admin',
      mobileNumbers: [{ number: '0000000000', isPrimary: true }],
      password: AUTH.SUPER_ADMIN_PASSWORD,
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
    logger.info(`[5] Super Admin — created (mobile: 0000000000)`);
    summary.superAdmin = { mobile: '0000000000', password: AUTH.SUPER_ADMIN_PASSWORD, created: true };
  } else {
    const hashed = await require('bcryptjs').hash(AUTH.SUPER_ADMIN_PASSWORD, AUTH.BCRYPT_ROUNDS);
    await User.findByIdAndUpdate(superAdmin._id, { roleId: roleByCode[ROLES.SUPER_ADMIN]._id, password: hashed, isDeleted: false, isFirst: false });
    logger.info(`[5] Super Admin — skipped (already exists, password re-synced)`);
    summary.superAdmin = { mobile: '0000000000', created: false, note: 'already exists, password re-synced' };
  }

  logger.info('Seeding complete ✓');
  return summary;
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
