const express = require('express');
const router = express.Router();
const roleController = require('../controllers/role.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const {
  createRoleValidator,
  updateRoleValidator,
  assignPermissionsValidator,
  mongoIdParamValidator,
} = require('../validators/role.validator');

/**
 * @swagger
 * tags:
 *   name: Roles
 *   description: |
 *     Role management — requires `role.*` permissions. System roles cannot be modified or deleted.
 *
 *     **Role Hierarchy & Permissions:**
 *
 *     | Role | Access |
 *     |------|--------|
 *     | `SUPER_ADMIN` | All permissions — full system access |
 *     | `ADMIN` | Shop CRUD, user CRUD, lend CRUD, customer CRUD, credit score, dashboard, reports, role/permission read |
 *     | `STAFF` | Shop read/update, user read/update (own shop), lend read, customer read, dashboard, reports |
 *     | `SHOP_OWNER` | Shop read, lend create/read/update, customer create/read/update, credit score, dashboard |
 *     | `USER` | Lend read, credit score read only |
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
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         module:
 *           type: string
 *           example: "lend"
 *         action:
 *           type: string
 *           example: "create"
 *         permissionCode:
 *           type: string
 *           example: "lend.create"
 *         description:
 *           type: string
 *           example: "Create lend"
 *     Role:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         roleName:
 *           type: string
 *           example: "Shop Owner"
 *         roleCode:
 *           type: string
 *           example: "SHOP_OWNER"
 *         description:
 *           type: string
 *           example: "Manages shop operations"
 *         permissions:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Permission'
 *         isSystemRole:
 *           type: boolean
 *           example: true
 *         isActive:
 *           type: boolean
 *           example: true
 */

/**
 * @swagger
 * /roles:
 *   post:
 *     summary: Create a new role
 *     tags: [Roles]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [roleName, roleCode]
 *             properties:
 *               roleName:
 *                 type: string
 *                 example: "Regional Manager"
 *               roleCode:
 *                 type: string
 *                 example: "REGIONAL_MANAGER"
 *               description:
 *                 type: string
 *                 example: "Manages regional operations"
 *               permissions:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["64f1a2b3c4d5e6f7a8b9c0d3"]
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Role created successfully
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
 *                           example: "Role created successfully"
 *                         role:
 *                           $ref: '#/components/schemas/Role'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission role.create
 *       409:
 *         description: Role code already exists
 */
router.post('/roles', authenticateJwt, authorize('role.create'), ...createRoleValidator, roleController.create.bind(roleController));

/**
 * @swagger
 * /roles:
 *   get:
 *     summary: List all roles
 *     tags: [Roles]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of roles with populated permissions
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
 *                           example: "Roles fetched successfully"
 *                         roles:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/Role'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission role.read
 */
router.get('/roles', authenticateJwt, authorize('role.read'), roleController.getAll.bind(roleController));

/**
 * @swagger
 * /roles/{id}:
 *   get:
 *     summary: Get role by ID
 *     tags: [Roles]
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
 *         description: Role found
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
 *                           example: "Role fetched successfully"
 *                         role:
 *                           $ref: '#/components/schemas/Role'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission role.read
 *       404:
 *         description: Role not found
 */
router.get('/roles/:id', authenticateJwt, authorize('role.read'), ...mongoIdParamValidator, roleController.getById.bind(roleController));

/**
 * @swagger
 * /roles/{id}:
 *   put:
 *     summary: Update a role (system roles cannot be modified)
 *     tags: [Roles]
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
 *               roleName:
 *                 type: string
 *               roleCode:
 *                 type: string
 *               description:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Role updated successfully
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
 *                           example: "Role updated successfully"
 *                         role:
 *                           $ref: '#/components/schemas/Role'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission or system role cannot be modified
 *       404:
 *         description: Role not found
 *       409:
 *         description: Role code already exists
 */
router.put('/roles/:id', authenticateJwt, authorize('role.update'), ...updateRoleValidator, roleController.update.bind(roleController));

/**
 * @swagger
 * /roles/{id}:
 *   delete:
 *     summary: Delete a role (system roles cannot be deleted)
 *     tags: [Roles]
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
 *         description: Role deleted successfully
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
 *                           example: "Role deleted successfully"
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission or system role cannot be deleted
 *       404:
 *         description: Role not found
 */
router.delete('/roles/:id', authenticateJwt, authorize('role.delete'), ...mongoIdParamValidator, roleController.remove.bind(roleController));

/**
 * @swagger
 * /roles/{id}/permissions:
 *   post:
 *     summary: Replace all permissions on a role
 *     tags: [Roles]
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
 *             required: [permissions]
 *             properties:
 *               permissions:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["64f1a2b3c4d5e6f7a8b9c0d3", "64f1a2b3c4d5e6f7a8b9c0d4"]
 *     responses:
 *       200:
 *         description: Permissions assigned successfully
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
 *                           example: "Permissions assigned successfully"
 *                         role:
 *                           $ref: '#/components/schemas/Role'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission role.update
 *       404:
 *         description: Role or permission not found
 */
router.post('/roles/:id/permissions', authenticateJwt, authorize('role.update'), ...assignPermissionsValidator, roleController.assignPermissions.bind(roleController));

/**
 * @swagger
 * /roles/{id}/permissions:
 *   patch:
 *     summary: Add or remove a single permission from a role
 *     description: |
 *       Toggles a single permission on a role without replacing the full list.
 *       Use `action: "add"` to add, `action: "remove"` to remove.
 *       System roles can have permissions toggled.
 *     tags: [Roles]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Role ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [permissionId, action]
 *             properties:
 *               permissionId:
 *                 type: string
 *                 description: MongoDB ObjectId of the permission
 *                 example: "64f1a2b3c4d5e6f7a8b9c0d3"
 *               action:
 *                 type: string
 *                 enum: [add, remove]
 *                 description: Whether to add or remove the permission
 *                 example: "add"
 *     responses:
 *       200:
 *         description: Permission updated successfully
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
 *                           example: "Permissions assigned successfully"
 *                         role:
 *                           $ref: '#/components/schemas/Role'
 *       400:
 *         description: Invalid action
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission role.update
 *       404:
 *         description: Role or permission not found
 */
router.patch('/roles/:id/permissions', authenticateJwt, authorize('role.update'), ...mongoIdParamValidator, roleController.updatePermission.bind(roleController));

module.exports = router;
