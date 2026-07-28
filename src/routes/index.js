const express = require('express');
const router = express.Router();
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const permissionRoutes = require('./permission.routes');
const roleRoutes = require('./role.routes');
const organizationRoutes = require('./organization.routes');

router.use(healthRoutes);
router.use(authRoutes);
router.use(permissionRoutes);
router.use(roleRoutes);
router.use(organizationRoutes);

module.exports = router;
