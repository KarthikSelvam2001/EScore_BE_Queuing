const express = require('express');
const router = express.Router();
const shopController = require('../controllers/shop.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const {
  createShopValidator,
  updateShopValidator,
  updateStatusValidator,
  mongoIdParamValidator,
} = require('../validators/shop.validator');

/**
 * @swagger
 * tags:
 *   name: Shops
 *   description: Shop management — requires `shop.*` permissions
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Shop:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         name:
 *           type: string
 *           example: "ColorCraft Paints"
 *         personName:
 *           type: string
 *           example: "Selvam Kumar"
 *         aadhaarNumber:
 *           type: string
 *           nullable: true
 *           example: "123456789012"
 *         logo:
 *           type: string
 *           nullable: true
 *           description: Base64 data URI (PNG/JPG/WEBP, max 50 KB) or URL
 *           example: null
 *         mobileNumbers:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/MobileNumber'
 *           example: [{"number": "9876543210", "isPrimary": true}]
 *         addresses:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Address'
 *         hasGst:
 *           type: boolean
 *           example: true
 *         gstNumber:
 *           type: string
 *           nullable: true
 *           example: "GST123456789"
 *         status:
 *           type: string
 *           enum: [active, inactive]
 *           example: "active"
 *         createdAt:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 *         updatedAt:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 */

/**
 * @swagger
 * /shops:
 *   post:
 *     summary: Create a new shop and auto-create a SHOP_OWNER user
 *     description: Creates a shop and automatically creates a linked user with the provided SHOP_OWNER roleId. Default password is `Password@123`.
 *     tags: [Shops]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, personName, roleId, mobileNumbers]
 *             properties:
 *               name:
 *                 type: string
 *                 example: "ColorCraft Paints"
 *               personName:
 *                 type: string
 *                 example: "Selvam Kumar"
 *               roleId:
 *                 type: string
 *                 description: Must be the ID of a role with roleCode SHOP_OWNER
 *                 example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *               mobileNumbers:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/MobileNumber'
 *                 example: [{"number": "9876543210", "isPrimary": true}]
 *               aadhaarNumber:
 *                 type: string
 *                 example: "123456789012"
 *               logo:
 *                 type: string
 *                 description: Base64 data URI (PNG/JPG/WEBP/GIF/BMP/SVG, max 50 KB) or URL
 *                 example: null
 *               addresses:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Address'
 *               hasGst:
 *                 type: boolean
 *                 example: false
 *               gstNumber:
 *                 type: string
 *                 example: "GST123456789"
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *                 example: "active"
 *     responses:
 *       201:
 *         description: Shop and SHOP_OWNER user created successfully
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         message:
 *                           type: string
 *                           example: "Shop created successfully"
 *                         shop:
 *                           $ref: '#/components/schemas/Shop'
 *                         user:
 *                           type: object
 *                           description: Auto-created SHOP_OWNER user (password is Password@123)
 *                           properties:
 *                             _id:
 *                               type: string
 *                               example: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                             name:
 *                               type: string
 *                               example: "Selvam Kumar"
 *                             mobileNumbers:
 *                               type: array
 *                               items:
 *                                 $ref: '#/components/schemas/MobileNumber'
 *                             role:
 *                               type: object
 *                               properties:
 *                                 _id:
 *                                   type: string
 *                                 roleName:
 *                                   type: string
 *                                   example: "Shop Owner"
 *                                 roleCode:
 *                                   type: string
 *                                   example: "SHOP_OWNER"
 *                             shop:
 *                               type: object
 *                               properties:
 *                                 _id:
 *                                   type: string
 *                                 name:
 *                                   type: string
 *                                   example: "ColorCraft Paints"
 *                             isActive:
 *                               type: boolean
 *                               example: true
 *       400:
 *         description: Validation error or roleId is not SHOP_OWNER
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.create
 *       404:
 *         description: Role not found
 *       409:
 *         description: Mobile number already registered
 */
router.post('/shops', authenticateJwt, authorize('shop.create'), ...createShopValidator, shopController.create.bind(shopController));

/**
 * @swagger
 * /shops:
 *   get:
 *     summary: List all shops
 *     tags: [Shops]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of shops
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         message:
 *                           type: string
 *                           example: "Shops fetched successfully"
 *                         shops:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/Shop'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.read
 */
router.get('/shops', authenticateJwt, authorize('shop.read'), shopController.getAll.bind(shopController));

/**
 * @swagger
 * /shops/{id}:
 *   get:
 *     summary: Get shop by ID
 *     tags: [Shops]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *     responses:
 *       200:
 *         description: Shop found
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         message:
 *                           type: string
 *                           example: "Shop fetched successfully"
 *                         shop:
 *                           $ref: '#/components/schemas/Shop'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.read
 *       404:
 *         description: Shop not found
 */
router.get('/shops/:id', authenticateJwt, authorize('shop.read'), ...mongoIdParamValidator, shopController.getById.bind(shopController));

/**
 * @swagger
 * /shops/{id}:
 *   put:
 *     summary: Update a shop
 *     tags: [Shops]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               personName:
 *                 type: string
 *               aadhaarNumber:
 *                 type: string
 *               logo:
 *                 type: string
 *                 description: Base64 data URI (max 50 KB) or URL
 *               mobileNumbers:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/MobileNumber'
 *               addresses:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Address'
 *               hasGst:
 *                 type: boolean
 *               gstNumber:
 *                 type: string
 *     responses:
 *       200:
 *         description: Shop updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         message:
 *                           type: string
 *                           example: "Shop updated successfully"
 *                         shop:
 *                           $ref: '#/components/schemas/Shop'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.update
 *       404:
 *         description: Shop not found
 */
router.put('/shops/:id', authenticateJwt, authorize('shop.update'), ...updateShopValidator, shopController.update.bind(shopController));

/**
 * @swagger
 * /shops/{id}:
 *   delete:
 *     summary: Soft delete a shop
 *     tags: [Shops]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Shop deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         message:
 *                           type: string
 *                           example: "Shop deleted successfully"
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.delete
 *       404:
 *         description: Shop not found
 */
router.delete('/shops/:id', authenticateJwt, authorize('shop.delete'), ...mongoIdParamValidator, shopController.remove.bind(shopController));

/**
 * @swagger
 * /shops/{id}/status:
 *   patch:
 *     summary: Update shop status (active / inactive)
 *     tags: [Shops]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *                 example: "inactive"
 *     responses:
 *       200:
 *         description: Status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         message:
 *                           type: string
 *                           example: "Shop status updated successfully"
 *                         shop:
 *                           $ref: '#/components/schemas/Shop'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.update
 *       404:
 *         description: Shop not found
 */
router.patch('/shops/:id/status', authenticateJwt, authorize('shop.update'), ...updateStatusValidator, shopController.updateStatus.bind(shopController));

module.exports = router;
