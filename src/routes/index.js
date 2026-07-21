const express = require('express');
const router = express.Router();
const healthRoutes = require('./health.routes');
const channelRoutes = require('./channel.routes');
const authRoutes = require('./auth.routes');

router.use(healthRoutes);
router.use(channelRoutes);
router.use(authRoutes);

module.exports = router;
