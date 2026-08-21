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
const { uploadLogo } = require('../middleware/upload.middleware');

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
 *         shopLogo:
 *           type: string
 *           nullable: true
 *           description: Full URL to shop logo image
 *           example: "http://localhost:3000/uploads/shop-logos/uuid.png"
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
 *         isDeleted:
 *           type: boolean
 *           example: false
 *         createdBy:
 *           $ref: '#/components/schemas/UserRef'
 *         updatedBy:
 *           nullable: true
 *           allOf:
 *             - $ref: '#/components/schemas/UserRef'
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
 *     description: |
 *       Creates a shop and automatically creates a linked SHOP_OWNER user. Default password is `Password@123`.
 *       Send as `multipart/form-data`. Array fields must be JSON stringified.
 *     tags: [Shops]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [name, personName, mobileNumbers]
 *             properties:
 *               name:
 *                 type: string
 *                 example: "ColorCraft Paints"
 *               personName:
 *                 type: string
 *                 example: "Selvam Kumar"
 *               mobileNumbers:
 *                 type: string
 *                 description: JSON stringified array e.g. [{"number":"9876543210","isPrimary":true}]
 *                 example: '[{"number":"9876543210","isPrimary":true}]'
 *               aadhaarNumber:
 *                 type: string
 *                 example: "123456789012"
 *               shopLogo:
 *                 type: string
 *                 format: binary
 *                 description: Image file (PNG/JPG/WEBP/GIF/BMP/SVG, max 50 KB)
 *               addresses:
 *                 type: string
 *                 description: JSON stringified array
 *               hasGst:
 *                 type: string
 *                 enum: [true, false]
 *                 example: "false"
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
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.create
 *       404:
 *         description: Role not found
 *       409:
 *         description: Mobile number already registered
 */
router.post('/shops', authenticateJwt, authorize('shop.create'), uploadLogo, ...createShopValidator, shopController.create.bind(shopController));

/**
 * @swagger
 * /shops:
 *   get:
 *     summary: List all shops (scoped by role)
 *     description: |
 *       - `SUPER_ADMIN` / `ADMIN` / `STAFF` — shops within their scope
 *       - `SHOP_OWNER` — only their own shop
 *     tags: [Shops]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           maximum: 100
 *         description: Records per page (max 100)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by shop name, person name, or mobile number
 *         example: "ColorCraft"
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive]
 *         description: Filter by shop status
 *       - in: query
 *         name: isDeleted
 *         schema:
 *           type: string
 *           enum: [false, true, all]
 *           default: "false"
 *         description: Filter by deleted status
 *     responses:
 *       200:
 *         description: Paginated list of shops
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
 *                         pagination:
 *                           $ref: '#/components/schemas/Pagination'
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
 *     description: Send as `multipart/form-data`. Array fields must be JSON stringified.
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               personName:
 *                 type: string
 *               aadhaarNumber:
 *                 type: string
 *               shopLogo:
 *                 type: string
 *                 format: binary
 *                 description: Image file (PNG/JPG/WEBP/GIF/BMP/SVG, max 50 KB)
 *               mobileNumbers:
 *                 type: string
 *                 description: JSON stringified array
 *               addresses:
 *                 type: string
 *                 description: JSON stringified array
 *               hasGst:
 *                 type: string
 *                 enum: [true, false]
 *               gstNumber:
 *                 type: string
 *     responses:
 *       200:
 *         description: Shop updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.update
 *       404:
 *         description: Shop not found
 */
router.put('/shops/:id', authenticateJwt, authorize('shop.update'), uploadLogo, ...updateShopValidator, shopController.update.bind(shopController));

/**
 * @swagger
 * /shops/{id}:
 *   delete:
 *     summary: Soft delete a shop (sets isDeleted=true)
 *     description: Deleted shops are excluded from all GET responses by default.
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
