const express = require('express');
const router = express.Router();
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const permissionRoutes = require('./permission.routes');
const roleRoutes = require('./role.routes');
const shopRoutes = require('./shop.routes');
const userRoutes = require('./user.routes');
const auditLogRoutes = require('./auditLog.routes');
const creditScoreRoutes = require('./creditScore.routes');
const lendRoutes = require('./lend.routes');
const userShopRoutes = require('./userShop.routes');
const seedRoutes = require('./seed.routes');
const dashboardRoutes = require('./dashboard.routes');

router.use(healthRoutes);
router.use(authRoutes);
router.use(permissionRoutes);
router.use(roleRoutes);
router.use(shopRoutes);
router.use(userRoutes);
router.use(auditLogRoutes);
router.use(creditScoreRoutes);
router.use(lendRoutes);
router.use(userShopRoutes);
router.use(seedRoutes);
router.use(dashboardRoutes);

module.exports = router;
