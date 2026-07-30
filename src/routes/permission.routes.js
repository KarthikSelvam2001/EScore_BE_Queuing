const express = require('express');
const router = express.Router();
const permissionController = require('../controllers/permission.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const {
  createPermissionValidator,
  updatePermissionValidator,
  mongoIdParamValidator,
} = require('../validators/permission.validator');

/**
 * @swagger
 * tags:
 *   name: Permissions
 *   description: Permission management endpoints
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Permission:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         module:
 *           type: string
 *           example: organization
 *         action:
 *           type: string
 *           example: create
 *         permissionCode:
 *           type: string
 *           example: organization.create
 *         description:
 *           type: string
 *           example: Create organization
 *     CreatePermissionRequest:
 *       type: object
 *       required: [module, action]
 *       properties:
 *         module:
 *           type: string
 *           example: organization
 *         action:
 *           type: string
 *           example: create
 *         description:
 *           type: string
 *           example: Create organization
 */

/**
 * @swagger
 * /permissions/default:
 *   post:
 *     summary: Seed default permissions
 *     tags: [Permissions]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       201:
 *         description: Default permissions seeded successfully
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/permissions/default',
  authenticateJwt,
  permissionController.seedDefaults.bind(permissionController)
);

/**
 * @swagger
 * /permissions:
 *   post:
 *     summary: Create a new permission
 *     tags: [Permissions]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreatePermissionRequest'
 *     responses:
 *       201:
 *         description: Permission created successfully
 *       400:
 *         description: Validation error
 *       409:
 *         description: Permission already exists
 */
router.post(
  '/permissions',
  authenticateJwt,
  ...createPermissionValidator,
  permissionController.create.bind(permissionController)
);

/**
 * @swagger
 * /permissions:
 *   get:
 *     summary: Get all permissions
 *     tags: [Permissions]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of permissions
 *       401:
 *         description: Unauthorized
 */
router.get('/permissions', authenticateJwt, permissionController.getAll.bind(permissionController));

/**
 * @swagger
 * /permissions/{id}:
 *   get:
 *     summary: Get permission by ID
 *     tags: [Permissions]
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
 *         description: Permission found
 *       404:
 *         description: Permission not found
 */
router.get(
  '/permissions/:id',
  authenticateJwt,
  ...mongoIdParamValidator,
  permissionController.getById.bind(permissionController)
);

/**
 * @swagger
 * /permissions/{id}:
 *   put:
 *     summary: Update a permission
 *     tags: [Permissions]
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
 *             $ref: '#/components/schemas/CreatePermissionRequest'
 *     responses:
 *       200:
 *         description: Permission updated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Permission not found
 *       409:
 *         description: Permission already exists
 */
router.put(
  '/permissions/:id',
  authenticateJwt,
  ...updatePermissionValidator,
  permissionController.update.bind(permissionController)
);

/**
 * @swagger
 * /permissions/{id}:
 *   delete:
 *     summary: Delete a permission
 *     tags: [Permissions]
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
 *         description: Permission deleted successfully
 *       404:
 *         description: Permission not found
 */
router.delete(
  '/permissions/:id',
  authenticateJwt,
  ...mongoIdParamValidator,
  permissionController.remove.bind(permissionController)
);

module.exports = router;
