const express = require('express');
const router = express.Router();
const userShopController = require('../controllers/userShop.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const { body, param } = require('express-validator');
const { validationResult } = require('express-validator');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS } = require('../utils/constants');

const handle = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res.status(HTTP_STATUS.BAD_REQUEST).json(ApiResponse.error(errors.array()[0].msg));
  next();
};

const assignValidator = [
  body('userId').notEmpty().isMongoId().withMessage('userId must be a valid ID'),
  body('shopIds').isArray({ min: 1 }).withMessage('shopIds must be a non-empty array'),
  body('shopIds.*').isMongoId().withMessage('Each shopId must be a valid ID'),
  handle,
];

const mongoIdParam = (name) => [
  param(name).isMongoId().withMessage(`${name} must be a valid ID`),
  handle,
];

/**
 * @swagger
 * tags:
 *   name: User Shop Mappings
 *   description: Assign and manage shop mappings for SUPER_ADMIN, ADMIN, STAFF, and SHOP_OWNER users
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     UserShopMapping:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         userId:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             name:
 *               type: string
 *               example: "Arjun Venkatesh"
 *             mobileNumbers:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/MobileNumber'
 *         shopId:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             name:
 *               type: string
 *               example: "ColorCraft Paints"
 *         isActive:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 */

/**
 * @swagger
 * /user-shops:
 *   post:
 *     summary: Assign a shop to an ADMIN or STAFF user
 *     description: |
 *       Maps a shop to a user. SUPER_ADMIN, ADMIN, STAFF, and SHOP_OWNER roles can be mapped.
 *       A user can be mapped to multiple shops.
 *       Returns 409 if the mapping already exists.
 *     tags: [User Shop Mappings]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, shopIds]
 *             properties:
 *               userId:
 *                 type: string
 *                 example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *               shopIds:
 *                 type: array
 *                 description: One or more shop IDs to assign to the user in a single call
 *                 items:
 *                   type: string
 *                 example: ["64f1a2b3c4d5e6f7a8b9c0d2", "64f1a2b3c4d5e6f7a8b9c0d3"]
 *     responses:
 *       201:
 *         description: Shops assigned to user successfully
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
 *                           example: "Shops assigned to user successfully"
 *                         mappings:
 *                           type: array
 *                           description: Newly created mappings
 *                           items:
 *                             $ref: '#/components/schemas/UserShopMapping'
 *                         skipped:
 *                           type: array
 *                           description: shopIds that were already mapped (skipped)
 *                           items:
 *                             type: string
 *                           example: ["64f1a2b3c4d5e6f7a8b9c0d2"]
 *       400:
 *         description: Validation error or role not mappable
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission user.update
 *       404:
 *         description: User or shop not found
 *       409:
 *         description: Mapping already exists
 */
router.post('/user-shops', authenticateJwt, authorize('user.update'), ...assignValidator, userShopController.assign.bind(userShopController));

/**
 * @swagger
 * /user-shops/user/{userId}:
 *   get:
 *     summary: Get all shops mapped to a user
 *     tags: [User Shop Mappings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *     responses:
 *       200:
 *         description: User shop mappings fetched successfully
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
 *                           example: "User shop mappings fetched successfully"
 *                         mappings:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/UserShopMapping'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission user.read
 *       404:
 *         description: User not found
 */
router.get('/user-shops/user/:userId', authenticateJwt, authorize('user.read'), ...mongoIdParam('userId'), userShopController.getByUserId.bind(userShopController));

/**
 * @swagger
 * /user-shops/shop/{shopId}:
 *   get:
 *     summary: Get all users mapped to a shop
 *     tags: [User Shop Mappings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: shopId
 *         required: true
 *         schema:
 *           type: string
 *         example: "64f1a2b3c4d5e6f7a8b9c0d2"
 *     responses:
 *       200:
 *         description: Shop user mappings fetched successfully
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
 *                           example: "Shop user mappings fetched successfully"
 *                         mappings:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/UserShopMapping'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission shop.read
 *       404:
 *         description: Shop not found
 */
router.get('/user-shops/shop/:shopId', authenticateJwt, authorize('shop.read'), ...mongoIdParam('shopId'), userShopController.getByShopId.bind(userShopController));

/**
 * @swagger
 * /user-shops/{id}:
 *   delete:
 *     summary: Remove a shop mapping from a user
 *     tags: [User Shop Mappings]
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
 *         description: Shop mapping removed successfully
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
 *                           example: "Shop mapping removed successfully"
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission user.update
 *       404:
 *         description: Mapping not found
 */
router.delete('/user-shops/:id', authenticateJwt, authorize('user.update'), ...mongoIdParam('id'), userShopController.remove.bind(userShopController));

module.exports = router;
