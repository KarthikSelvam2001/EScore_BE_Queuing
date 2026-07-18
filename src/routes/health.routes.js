const express = require('express');
const router = express.Router();
const healthController = require('../controllers/health.controller');

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check
 *     tags: [Health]
 *     security: []
 *     responses:
 *       200:
 *         description: Server is healthy
 */
router.get('/health', healthController.checkHealth);
router.get('/test-bot', async (req, res) => {
  const slackService = require('../services/slack.service');
  const result = await slackService.testBotPermissions();
  res.json(result);
});

router.get('/test-create', async (req, res) => {
  const slackService = require('../services/slack.service');
  try {
    const randomName = `test-${Date.now()}`;
    const result = await slackService.createChannel(randomName, false);
    res.json({ success: true, result });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

module.exports = router;
