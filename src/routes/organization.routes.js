const express = require('express');
const router = express.Router();
const organizationController = require('../controllers/organization.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const {
  createOrganizationValidator,
  updateOrganizationValidator,
  updateStatusValidator,
  mongoIdParamValidator,
} = require('../validators/organization.validator');

/**
 * @swagger
 * tags:
 *   name: Organizations
 *   description: Organization management endpoints
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Organization:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         name:
 *           type: string
 *           example: Acme Corp
 *         code:
 *           type: string
 *           example: ACME
 *         email:
 *           type: string
 *           example: admin@acme.com
 *         phone:
 *           type: string
 *           example: "+919876543210"
 *         address:
 *           type: string
 *           example: 123 Main St, City
 *         logo:
 *           type: string
 *           example: https://acme.com/logo.png
 *         website:
 *           type: string
 *           example: https://acme.com
 *         status:
 *           type: string
 *           enum: [active, inactive]
 *           example: active
 *     CreateOrganizationRequest:
 *       type: object
 *       required: [name, code, email]
 *       properties:
 *         name:
 *           type: string
 *           example: Acme Corp
 *         code:
 *           type: string
 *           example: ACME
 *         email:
 *           type: string
 *           example: admin@acme.com
 *         phone:
 *           type: string
 *           example: "+919876543210"
 *         address:
 *           type: string
 *           example: 123 Main St, City
 *         logo:
 *           type: string
 *           example: https://acme.com/logo.png
 *         website:
 *           type: string
 *           example: https://acme.com
 *         status:
 *           type: string
 *           enum: [active, inactive]
 *           example: active
 *     UpdateStatusRequest:
 *       type: object
 *       required: [status]
 *       properties:
 *         status:
 *           type: string
 *           enum: [active, inactive]
 *           example: inactive
 */

/**
 * @swagger
 * /organizations:
 *   post:
 *     summary: Create a new organization
 *     tags: [Organizations]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateOrganizationRequest'
 *     responses:
 *       201:
 *         description: Organization created successfully
 *       400:
 *         description: Validation error
 *       409:
 *         description: Organization code or email already exists
 */
router.post(
  '/organizations',
  authenticateJwt,
  ...createOrganizationValidator,
  organizationController.create.bind(organizationController)
);

/**
 * @swagger
 * /organizations:
 *   get:
 *     summary: Get all organizations
 *     tags: [Organizations]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of organizations
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/organizations',
  authenticateJwt,
  organizationController.getAll.bind(organizationController)
);

/**
 * @swagger
 * /organizations/{id}:
 *   get:
 *     summary: Get organization by ID
 *     tags: [Organizations]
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
 *         description: Organization found
 *       404:
 *         description: Organization not found
 */
router.get(
  '/organizations/:id',
  authenticateJwt,
  ...mongoIdParamValidator,
  organizationController.getById.bind(organizationController)
);

/**
 * @swagger
 * /organizations/{id}:
 *   put:
 *     summary: Update an organization
 *     tags: [Organizations]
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
 *             $ref: '#/components/schemas/CreateOrganizationRequest'
 *     responses:
 *       200:
 *         description: Organization updated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Organization not found
 *       409:
 *         description: Code or email already exists
 */
router.put(
  '/organizations/:id',
  authenticateJwt,
  ...updateOrganizationValidator,
  organizationController.update.bind(organizationController)
);

/**
 * @swagger
 * /organizations/{id}:
 *   delete:
 *     summary: Soft delete an organization
 *     tags: [Organizations]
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
 *         description: Organization deleted successfully
 *       404:
 *         description: Organization not found
 */
router.delete(
  '/organizations/:id',
  authenticateJwt,
  ...mongoIdParamValidator,
  organizationController.remove.bind(organizationController)
);

/**
 * @swagger
 * /organizations/{id}/status:
 *   patch:
 *     summary: Update organization status
 *     tags: [Organizations]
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
 *             $ref: '#/components/schemas/UpdateStatusRequest'
 *     responses:
 *       200:
 *         description: Status updated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Organization not found
 */
router.patch(
  '/organizations/:id/status',
  authenticateJwt,
  ...updateStatusValidator,
  organizationController.updateStatus.bind(organizationController)
);

module.exports = router;
