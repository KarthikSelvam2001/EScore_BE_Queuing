const express = require('express');
const router = express.Router();
const channelController = require('../controllers/channel.controller');
const { authenticateApiKey } = require('../middleware/auth.middleware');
const { validateCreateChannel } = require('../middleware/validation.middleware');

/**
 * @swagger
 * /channels:
 *   post:
 *     summary: Create a Slack channel
 *     tags: [Channels]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 example: my-channel
 *               isPrivate:
 *                 type: boolean
 *                 example: false
 *     responses:
 *       201:
 *         description: Channel created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Channel already exists
 */
router.post(
  '/channels',
  authenticateApiKey,
  validateCreateChannel,
  channelController.createChannel
);

module.exports = router;
