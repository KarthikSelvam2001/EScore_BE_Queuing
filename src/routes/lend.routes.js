const express = require('express');
const router = express.Router();
const controller = require('../controllers/lend.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { createLendValidator, mongoIdParamValidator } = require('../validators/lend.validator');

/**
 * @swagger
 * tags:
 *   name: Lends
 *   description: |
 *     Lend management. Shop owners create lend records for their customers.
 *     All lend routes require Bearer token authentication.
 *
 *     **Access Control:**
 *     | Role        | GET /lends returns                        |
 *     |-------------|-------------------------------------------|
 *     | SUPER_ADMIN | All lends in the system                   |
 *     | ORG_ADMIN   | All lends under their organization        |
 *     | ADMIN       | All lends under their organization        |
 *     | SHOP_OWNER  | Only lends they personally created        |
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     CreateLendRequest:
 *       type: object
 *       required: [name, aadhaarNumber, phoneNumber, endDate, totalAmount, lendAmount, remarks, confirmed]
 *       properties:
 *         name:
 *           type: string
 *           example: "Murugan Paints"
 *           description: Customer or shop name
 *         aadhaarNumber:
 *           type: string
 *           example: "123456789012"
 *           description: Exactly 12 digits
 *         phoneNumber:
 *           type: string
 *           example: "+919876543210"
 *           description: Used to find or create the customer record
 *         endDate:
 *           type: string
 *           format: date
 *           example: "2025-12-31"
 *           description: Must be a future date
 *         totalAmount:
 *           type: number
 *           example: 50000
 *           description: Total invoice amount (must be > 0)
 *         lendAmount:
 *           type: number
 *           example: 20000
 *           description: Amount lent (must be > 0 and ≤ totalAmount)
 *         remarks:
 *           type: string
 *           example: "Regular dealer, trusted"
 *         gstInvoiceNumber:
 *           type: string
 *           example: "GST2025001"
 *           description: Optional
 *         gstBillFile:
 *           type: string
 *           example: "https://example.com/bills/gst2025001.pdf"
 *           description: Optional URL to GST bill
 *         confirmed:
 *           type: boolean
 *           example: true
 *           description: Must be true to submit
 *     LendResponse:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         name:
 *           type: string
 *           example: "Murugan Paints"
 *         aadhaarNumber:
 *           type: string
 *           example: "123456789012"
 *         phoneNumber:
 *           type: string
 *           example: "+919876543210"
 *         endDate:
 *           type: string
 *           example: "2025-12-31T00:00:00.000Z"
 *         totalAmount:
 *           type: number
 *           example: 50000
 *         lendAmount:
 *           type: number
 *           example: 20000
 *         remarks:
 *           type: string
 *           example: "Regular dealer, trusted"
 *         gstInvoiceNumber:
 *           type: string
 *           example: "GST2025001"
 *         gstBillFile:
 *           type: string
 *           example: "https://example.com/bills/gst2025001.pdf"
 *         confirmed:
 *           type: boolean
 *           example: true
 *         status:
 *           type: string
 *           enum: [pending, completed, overdue]
 *           example: "pending"
 *         customerId:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             mobileNumber:
 *               type: string
 *         createdBy:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             name:
 *               type: string
 *             username:
 *               type: string
 *         organizationId:
 *           type: string
 *         createdAt:
 *           type: string
 *         updatedAt:
 *           type: string
 */

/**
 * @swagger
 * /lends:
 *   post:
 *     summary: Create a new lend record
 *     description: |
 *       Creates a lend record for a customer. The customer is looked up by `phoneNumber`.
 *       If no customer exists with that number, one is created automatically.
 *       `createdBy` and `organizationId` are taken from the logged-in user's token.
 *
 *       **Validation Rules:**
 *       - `aadhaarNumber` must be exactly 12 digits
 *       - `endDate` must be a future date
 *       - `lendAmount` must not exceed `totalAmount`
 *       - `confirmed` must be `true`
 *       - One `aadhaarNumber` can only link to one `phoneNumber` (and vice versa)
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateLendRequest'
 *     responses:
 *       201:
 *         description: Lend created successfully
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               data:
 *                 lend:
 *                   _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                   name: "Murugan Paints"
 *                   lendAmount: 20000
 *                   totalAmount: 50000
 *                   status: "pending"
 *                   confirmed: true
 *                   customerId:
 *                     _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                     mobileNumber: "+919876543210"
 *                   createdBy:
 *                     _id: "64f1a2b3c4d5e6f7a8b9c0d3"
 *                     name: "Selvam Paints"
 *                     username: "selvam_shopowner"
 *       400:
 *         description: Validation error (invalid aadhaar / past endDate / lendAmount > totalAmount / confirmed false)
 *       401:
 *         description: Unauthorized — Bearer token required
 *       409:
 *         description: Aadhaar linked to different phone, or phone linked to different Aadhaar
 */
router.post('/lends', authenticateJwt, createLendValidator, controller.create);

/**
 * @swagger
 * /lends:
 *   get:
 *     summary: Get all lends
 *     description: |
 *       Returns lends filtered by the logged-in user's role:
 *       - **SUPER_ADMIN** → all lends
 *       - **ORG_ADMIN / ADMIN** → lends under their organization
 *       - **SHOP_OWNER** → only lends they created
 *
 *       Each lend includes populated `customerId` (mobileNumber) and `createdBy` (name, username).
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of lends
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               data:
 *                 lends:
 *                   - _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                     name: "Murugan Paints"
 *                     lendAmount: 20000
 *                     status: "pending"
 *                     customerId:
 *                       _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                       mobileNumber: "+919876543210"
 *                     createdBy:
 *                       _id: "64f1a2b3c4d5e6f7a8b9c0d3"
 *                       name: "Selvam Paints"
 *                       username: "selvam_shopowner"
 *       401:
 *         description: Unauthorized
 */
router.get('/lends', authenticateJwt, controller.getAll);

/**
 * @swagger
 * /lends/{id}:
 *   get:
 *     summary: Get lend by ID
 *     description: Returns a single lend with populated customer and creator details.
 *     tags: [Lends]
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
 *         description: Lend found
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               data:
 *                 lend:
 *                   _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                   name: "Murugan Paints"
 *                   aadhaarNumber: "123456789012"
 *                   phoneNumber: "+919876543210"
 *                   lendAmount: 20000
 *                   totalAmount: 50000
 *                   status: "pending"
 *                   endDate: "2025-12-31T00:00:00.000Z"
 *                   customerId:
 *                     _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                     mobileNumber: "+919876543210"
 *                   createdBy:
 *                     _id: "64f1a2b3c4d5e6f7a8b9c0d3"
 *                     name: "Selvam Paints"
 *                     username: "selvam_shopowner"
 *       400:
 *         description: Invalid MongoDB ID format
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Lend not found
 */
router.get('/lends/:id', authenticateJwt, mongoIdParamValidator, controller.getById);

module.exports = router;
