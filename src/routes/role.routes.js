const express = require('express');
const router = express.Router();
const roleController = require('../controllers/role.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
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
 *   description: Role management endpoints
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Role:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         roleName:
 *           type: string
 *           example: Organization Admin
 *         roleCode:
 *           type: string
 *           example: ORG_ADMIN
 *         description:
 *           type: string
 *           example: Manages organization settings
 *         organizationId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d2
 *         permissions:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Permission'
 *         isSystemRole:
 *           type: boolean
 *           example: false
 *         isActive:
 *           type: boolean
 *           example: true
 *     CreateRoleRequest:
 *       type: object
 *       required: [roleName, roleCode]
 *       properties:
 *         roleName:
 *           type: string
 *           example: Organization Admin
 *         roleCode:
 *           type: string
 *           example: ORG_ADMIN
 *         description:
 *           type: string
 *           example: Manages organization settings
 *         organizationId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d2
 *         permissions:
 *           type: array
 *           items:
 *             type: string
 *           example: [64f1a2b3c4d5e6f7a8b9c0d3]
 *         isSystemRole:
 *           type: boolean
 *           example: false
 *         isActive:
 *           type: boolean
 *           example: true
 *     AssignPermissionsRequest:
 *       type: object
 *       required: [permissions]
 *       properties:
 *         permissions:
 *           type: array
 *           items:
 *             type: string
 *           example: [64f1a2b3c4d5e6f7a8b9c0d3, 64f1a2b3c4d5e6f7a8b9c0d4]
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
 *             $ref: '#/components/schemas/CreateRoleRequest'
 *     responses:
 *       201:
 *         description: Role created successfully
 *       400:
 *         description: Validation error
 *       409:
 *         description: Role code already exists
 */
router.post(
  '/roles',
  authenticateJwt,
  ...createRoleValidator,
  roleController.create.bind(roleController)
);

/**
 * @swagger
 * /roles:
 *   get:
 *     summary: Get all roles
 *     tags: [Roles]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of roles
 *       401:
 *         description: Unauthorized
 */
router.get('/roles', authenticateJwt, roleController.getAll.bind(roleController));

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
 *       404:
 *         description: Role not found
 */
router.get(
  '/roles/:id',
  authenticateJwt,
  ...mongoIdParamValidator,
  roleController.getById.bind(roleController)
);

/**
 * @swagger
 * /roles/{id}:
 *   put:
 *     summary: Update a role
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
 *             $ref: '#/components/schemas/CreateRoleRequest'
 *     responses:
 *       200:
 *         description: Role updated successfully
 *       400:
 *         description: Validation error
 *       403:
 *         description: System roles cannot be modified
 *       404:
 *         description: Role not found
 *       409:
 *         description: Role code already exists
 */
router.put(
  '/roles/:id',
  authenticateJwt,
  ...updateRoleValidator,
  roleController.update.bind(roleController)
);

/**
 * @swagger
 * /roles/{id}:
 *   delete:
 *     summary: Delete a role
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
 *       403:
 *         description: System roles cannot be deleted
 *       404:
 *         description: Role not found
 */
router.delete(
  '/roles/:id',
  authenticateJwt,
  ...mongoIdParamValidator,
  roleController.remove.bind(roleController)
);

/**
 * @swagger
 * /roles/{id}/permissions:
 *   post:
 *     summary: Assign permissions to a role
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
 *             $ref: '#/components/schemas/AssignPermissionsRequest'
 *     responses:
 *       200:
 *         description: Permissions assigned successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Role or permission not found
 */
router.post(
  '/roles/:id/permissions',
  authenticateJwt,
  ...assignPermissionsValidator,
  roleController.assignPermissions.bind(roleController)
);

module.exports = router;
