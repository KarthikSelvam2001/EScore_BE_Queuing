const express = require('express');
const router = express.Router();
const permissionController = require('../controllers/permission.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const {
  createPermissionValidator,
  updatePermissionValidator,
  mongoIdParamValidator,
} = require('../validators/permission.validator');

/**
 * @swagger
 * tags:
 *   name: Permissions
 *   description: Permission management — requires `permission.*` permissions
 */

/**
 * @swagger
 * /permissions/default:
 *   post:
 *     summary: Seed all default permissions (29 total across all modules)
 *     description: |
 *       Seeds default permissions for modules: `shop`, `user`, `role`, `permission`, `lend`, `customer`, `credit_score`, `dashboard`, `report`, `audit_log`.
 *       Safe to call multiple times — skips existing codes.
 *     tags: [Permissions]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       201:
 *         description: Default permissions seeded successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission permission.create
 */
router.post('/permissions/default', authenticateJwt, authorize('permission.create'), permissionController.seedDefaults.bind(permissionController));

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
 *             type: object
 *             required: [module, action]
 *             properties:
 *               module:
 *                 type: string
 *                 example: "lend"
 *               action:
 *                 type: string
 *                 example: "create"
 *               description:
 *                 type: string
 *                 example: "Create lend record"
 *     responses:
 *       201:
 *         description: Permission created — permissionCode auto-generated as `module.action`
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
 *                         permission:
 *                           $ref: '#/components/schemas/Permission'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission permission.create
 *       409:
 *         description: Permission code already exists
 */
router.post('/permissions', authenticateJwt, authorize('permission.create'), ...createPermissionValidator, permissionController.create.bind(permissionController));

/**
 * @swagger
 * /permissions:
 *   get:
 *     summary: List all permissions
 *     tags: [Permissions]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of permissions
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
 *                         permissions:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/Permission'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission permission.read
 */
router.get('/permissions', authenticateJwt, authorize('permission.read'), permissionController.getAll.bind(permissionController));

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
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission permission.read
 *       404:
 *         description: Permission not found
 */
router.get('/permissions/:id', authenticateJwt, authorize('permission.read'), ...mongoIdParamValidator, permissionController.getById.bind(permissionController));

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
 *             type: object
 *             properties:
 *               module:
 *                 type: string
 *               action:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Permission updated — permissionCode auto-recalculated
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission permission.update
 *       404:
 *         description: Permission not found
 *       409:
 *         description: Permission code already exists
 */
router.put('/permissions/:id', authenticateJwt, authorize('permission.update'), ...updatePermissionValidator, permissionController.update.bind(permissionController));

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
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission permission.delete
 *       404:
 *         description: Permission not found
 */
router.delete('/permissions/:id', authenticateJwt, authorize('permission.delete'), ...mongoIdParamValidator, permissionController.remove.bind(permissionController));

module.exports = router;
