require('dotenv').config();
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const isStandalone = require.main === module;
const Permission = require('../models/permission.model');
const Role = require('../models/role.model');
const User = require('../models/user.model');
const Organization = require('../models/organization.model');
const AuditLog = require('../models/auditLog.model');
const { PERMISSIONS, ROLES } = require('../utils/constants');

const SEEDER_IP = 'seeder';

const DEFAULT_ROLES = [
  {
    roleName: 'Super Admin',
    roleCode: ROLES.SUPER_ADMIN,
    description: 'Full system access',
    isSystemRole: true,
  },
  {
    roleName: 'Organization Admin',
    roleCode: ROLES.ORG_ADMIN,
    description: 'Manages organization',
    isSystemRole: true,
  },
  {
    roleName: 'Admin',
    roleCode: ROLES.ADMIN,
    description: 'Administrative access',
    isSystemRole: true,
  },
  {
    roleName: 'Shop Owner',
    roleCode: ROLES.SHOP_OWNER,
    description: 'Manages shop operations',
    isSystemRole: true,
  },
  {
    roleName: 'User',
    roleCode: ROLES.USER,
    description: 'Standard user access',
    isSystemRole: true,
  },
];

// Permissions assigned per role (permissionCode patterns)
const ROLE_PERMISSION_MAP = {
  [ROLES.ORG_ADMIN]: [
    'organization.read',
    'organization.update',
    'user.create',
    'user.read',
    'user.update',
    'user.delete',
    'role.read',
    'permission.read',
  ],
  [ROLES.ADMIN]: [
    'organization.read',
    'user.create',
    'user.read',
    'user.update',
    'role.read',
    'permission.read',
  ],
  [ROLES.SHOP_OWNER]: ['organization.read', 'user.read'],
  [ROLES.USER]: ['organization.read', 'user.read'],
};

const SAMPLE_ORGS = [
  {
    name: 'ColorCraft Paints Pvt Ltd',
    code: 'COLORCRAFT',
    email: 'admin@colorcraft.com',
    phone: '+11000000001',
    address: '12 Pigment Lane, Chennai',
    website: 'https://colorcraft.com',
    status: 'active',
  },
  {
    name: 'PrimePlus Dealers',
    code: 'PRIMEPLUS',
    email: 'admin@primeplusdealers.com',
    phone: '+11000000002',
    address: '88 Coating Blvd, Coimbatore',
    website: 'https://primeplusdealers.com',
    status: 'active',
  },
];

// Sample users per role — [roleCode, orgIndex (0/1/null), userData]
const SAMPLE_USERS = [
  {
    roleCode: ROLES.ORG_ADMIN,
    orgIndex: 0,
    user: {
      name: 'Rajan Krishnamurthy',
      username: 'rajan_orgadmin',
      mobileNumber: '+11000000010',
      email: 'rajan@colorcraft.com',
      password: 'OrgAdmin@123',
    },
  },
  {
    roleCode: ROLES.ORG_ADMIN,
    orgIndex: 1,
    user: {
      name: 'Meena Subramaniam',
      username: 'meena_orgadmin',
      mobileNumber: '+11000000011',
      email: 'meena@primeplusdealers.com',
      password: 'OrgAdmin@123',
    },
  },
  {
    roleCode: ROLES.ADMIN,
    orgIndex: 0,
    user: {
      name: 'Arjun Venkatesh',
      username: 'arjun_admin',
      mobileNumber: '+11000000020',
      email: 'arjun@colorcraft.com',
      password: 'Admin@123',
    },
  },
  {
    roleCode: ROLES.ADMIN,
    orgIndex: 1,
    user: {
      name: 'Priya Nataraj',
      username: 'priya_admin',
      mobileNumber: '+11000000021',
      email: 'priya@primeplusdealers.com',
      password: 'Admin@123',
    },
  },
  {
    roleCode: ROLES.SHOP_OWNER,
    orgIndex: 0,
    user: {
      name: 'Selvam Paints',
      username: 'selvam_shopowner',
      mobileNumber: '+11000000030',
      email: 'selvam@colorcraft.com',
      password: 'ShopOwner@123',
    },
  },
  {
    roleCode: ROLES.SHOP_OWNER,
    orgIndex: 1,
    user: {
      name: 'Kavitha Dealers',
      username: 'kavitha_shopowner',
      mobileNumber: '+11000000031',
      email: 'kavitha@primeplusdealers.com',
      password: 'ShopOwner@123',
    },
  },
  {
    roleCode: ROLES.USER,
    orgIndex: 0,
    user: {
      name: 'Dinesh Kumar',
      username: 'dinesh_user',
      mobileNumber: '+11000000040',
      email: 'dinesh@colorcraft.com',
      password: 'User@123',
    },
  },
  {
    roleCode: ROLES.USER,
    orgIndex: 1,
    user: {
      name: 'Lakshmi Raj',
      username: 'lakshmi_user',
      mobileNumber: '+11000000041',
      email: 'lakshmi@primeplusdealers.com',
      password: 'User@123',
    },
  },
];

const audit = (userId, action, module, newData, oldData = null) =>
  AuditLog.create({ userId, action, module, oldData, newData, ipAddress: SEEDER_IP });

const runSeed = async () => {
  // ── 1. Permissions ──────────────────────────────────────────────────────────
  console.log('\nSeeding permissions...');
  await Permission.insertMany(PERMISSIONS.DEFAULTS, { ordered: false }).catch(() => {});
  const allPermissions = await Permission.find();
  const permByCode = Object.fromEntries(allPermissions.map((p) => [p.permissionCode, p]));
  console.log(`  ${allPermissions.length} permissions ready`);

  // ── 2. Roles ─────────────────────────────────────────────────────────────────
  console.log('\nSeeding roles...');
  for (const roleData of DEFAULT_ROLES) {
    await Role.findOneAndUpdate({ roleCode: roleData.roleCode }, roleData, {
      upsert: true,
      new: true,
    });
  }
  const allRoles = await Role.find();
  const roleByCode = Object.fromEntries(allRoles.map((r) => [r.roleCode, r]));
  console.log(`  ${allRoles.length} roles ready`);

  // ── 3. Assign permissions to Super Admin ─────────────────────────────────────
  console.log('\nAssigning permissions to Super Admin...');
  const allPermIds = allPermissions.map((p) => p._id);
  await Role.findOneAndUpdate({ roleCode: ROLES.SUPER_ADMIN }, { permissions: allPermIds });
  console.log(`  ${allPermIds.length} permissions assigned to Super Admin`);

  // ── 4. Assign permissions to other roles ─────────────────────────────────────
  console.log('\nAssigning permissions to other roles...');
  for (const [roleCode, codes] of Object.entries(ROLE_PERMISSION_MAP)) {
    const role = roleByCode[roleCode];
    if (!role) continue;
    const ids = codes.map((c) => permByCode[c]?._id).filter(Boolean);
    await Role.findByIdAndUpdate(role._id, { permissions: ids });
    console.log(`  ${roleCode}: ${ids.length} permissions assigned`);
  }

  // ── 5. Super Admin user ───────────────────────────────────────────────────────
  console.log('\nSeeding Super Admin user...');
  const superAdminRole = roleByCode[ROLES.SUPER_ADMIN];
  let superAdmin = await User.findOne({ username: 'superadmin' });
  if (!superAdmin) {
    superAdmin = await User.create({
      name: 'Super Admin',
      username: 'superadmin',
      mobileNumber: '+10000000000',
      email: 'superadmin@escore.com',
      password: 'SuperAdmin@123',
      roleId: superAdminRole._id,
      isActive: true,
    });
    await audit(superAdmin._id, 'create', 'user', superAdmin.toSafeObject());
    console.log('  Super Admin created  |  username: superadmin  |  password: SuperAdmin@123');
  } else {
    console.log('  Super Admin already exists, skipping');
  }

  // ── 6. Sample organizations ───────────────────────────────────────────────────
  console.log('\nSeeding sample organizations...');
  const orgs = [];
  for (const orgData of SAMPLE_ORGS) {
    let org = await Organization.findOne({ code: orgData.code });
    if (!org) {
      org = await Organization.create(orgData);
      await audit(superAdmin._id, 'create', 'organization', org.toObject());
      console.log(`  Created org: ${org.name}`);
    } else {
      console.log(`  Org already exists: ${org.name}`);
    }
    orgs.push(org);
  }

  // ── 7. Sample users for each role ─────────────────────────────────────────────
  console.log('\nSeeding sample users...');
  for (const entry of SAMPLE_USERS) {
    const { roleCode, orgIndex, user: userData } = entry;
    const role = roleByCode[roleCode];
    const org = orgs[orgIndex];

    const existing = await User.findOne({ username: userData.username });
    if (!existing) {
      const created = await User.create({
        ...userData,
        roleId: role._id,
        organizationId: org._id,
        isActive: true,
      });
      await audit(superAdmin._id, 'create', 'user', created.toSafeObject());
      console.log(`  Created [${roleCode}] ${created.username}  |  password: ${userData.password}`);
    } else {
      console.log(`  Already exists: ${userData.username}`);
    }
  }

  // ── 8. Audit log for role permission assignments (once only) ─────────────────
  console.log('\nLogging role permission assignments...');
  const existingAudit = await AuditLog.findOne({
    action: 'permission_change',
    module: 'role',
    ipAddress: SEEDER_IP,
  });
  if (!existingAudit) {
    for (const [roleCode, codes] of Object.entries(ROLE_PERMISSION_MAP)) {
      const role = roleByCode[roleCode];
      if (!role) continue;
      await audit(superAdmin._id, 'permission_change', 'role', {
        roleCode,
        permissionsAssigned: codes,
      });
    }
    await audit(superAdmin._id, 'permission_change', 'role', {
      roleCode: ROLES.SUPER_ADMIN,
      permissionsAssigned: allPermissions.map((p) => p.permissionCode),
    });
    console.log('  Role permission audit logs created');
  } else {
    console.log('  Role permission audit logs already exist, skipping');
  }

  logger.info('Seeding complete ✓');
};

// Standalone mode: npm run seed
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
