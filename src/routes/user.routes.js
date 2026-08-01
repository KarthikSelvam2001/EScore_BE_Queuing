const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { updateSettingsValidator } = require('../validators/user.validator');

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: User profile management
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     UpdateSettingsRequest:
 *       type: object
 *       properties:
 *         isDark:
 *           type: boolean
 *           example: true
 *         fontFamily:
 *           type: string
 *           example: Roboto
 *         fontSize:
 *           type: integer
 *           minimum: 8
 *           maximum: 32
 *           example: 16
 *         colorCode:
 *           type: string
 *           example: "#FF5722"
 *           description: Valid hex color code
 *         brightness:
 *           type: integer
 *           minimum: 0
 *           maximum: 100
 *           example: 80
 *         isDefault:
 *           type: boolean
 *           example: false
 */

/**
 * @swagger
 * /users/settings:
 *   patch:
 *     summary: Update logged-in user settings
 *     description: |
 *       Updates UI settings for the currently authenticated user.
 *       All fields are optional — send only what you want to change.
 *       `isDefault` is automatically set to `false` when any setting is updated.
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateSettingsRequest'
 *     responses:
 *       200:
 *         description: Settings updated — returns full updated user object
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               data:
 *                 message: Settings updated successfully
 *                 user:
 *                   _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                   username: selvam_shopowner
 *                   settings:
 *                     isDark: true
 *                     fontFamily: Roboto
 *                     fontSize: 16
 *                     colorCode: "#FF5722"
 *                     brightness: 80
 *                     isDefault: false
 *       400:
 *         description: Validation error (invalid hex, fontSize out of range, etc.)
 *       401:
 *         description: Unauthorized — Bearer token required
 */
router.patch('/users/settings', authenticateJwt, updateSettingsValidator, (req, res, next) =>
  userController.updateSettings(req, res, next)
);

module.exports = router;
