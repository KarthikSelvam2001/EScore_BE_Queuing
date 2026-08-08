const express = require('express');
const router = express.Router();
const controller = require('../controllers/lend.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const {
  createLendValidator,
  mongoIdParamValidator,
  lendOtpRequestValidator,
  lendOtpVerifyValidator,
  lendSummaryValidator,
} = require('../validators/lend.validator');

/**
 * @swagger
 * tags:
 *   name: Lends
 *   description: |
 *     Lend management — requires `lend.*` permissions.
 *
 *     **Lend creation flow (OTP confirm):**
 *     ```
 *     1. POST /lends/request-otp   → sends 4-digit OTP to customer primary mobile
 *     2. POST /lends/verify-otp    → verifies OTP + creates lend + returns invoice
 *     ```
 *
 *     **Access control for GET /lends:**
 *     | Role        | Returns                            |
 *     |-------------|------------------------------------|
 *     | SUPER_ADMIN | All lends in the system            |
 *     | ADMIN       | All lends under their shop         |
 *     | STAFF       | All lends in the system            |
 *     | SHOP_OWNER  | Only lends they personally created |
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Lend:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         customerId:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             name:
 *               type: string
 *               example: "Ravi Kumar"
 *             aadhaarNumber:
 *               type: string
 *               example: "123456789012"
 *             mobileNumbers:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/MobileNumber'
 *         createdBy:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             name:
 *               type: string
 *               example: "Selvam"
 *             mobileNumbers:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/MobileNumber'
 *         shopId:
 *           type: string
 *           nullable: true
 *           example: "64f1a2b3c4d5e6f7a8b9c0d3"
 *         lendAmount:
 *           type: number
 *           example: 15000
 *         endDate:
 *           type: string
 *           format: date
 *           example: "2026-01-01"
 *         remarks:
 *           type: string
 *           nullable: true
 *           example: "Paint materials"
 *         hasGst:
 *           type: boolean
 *           example: false
 *         gstInvoiceNumber:
 *           type: string
 *           nullable: true
 *           description: Present only when hasGst is true
 *           example: "GST20250001"
 *         gstBillFile:
 *           type: string
 *           nullable: true
 *           description: Present only when hasGst is true. Base64 data URI or URL
 *         confirmed:
 *           type: boolean
 *           example: true
 *         status:
 *           type: string
 *           enum: [pending, completed, overdue]
 *           example: "pending"
 *         createdAt:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 *         updatedAt:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 *     LendData:
 *       type: object
 *       required: [lendAmount, endDate]
 *       properties:
 *         lendAmount:
 *           type: number
 *           example: 15000
 *         endDate:
 *           type: string
 *           format: date
 *           example: "2026-01-01"
 *         remarks:
 *           type: string
 *           nullable: true
 *           example: "Paint materials"
 *         hasGst:
 *           type: boolean
 *           example: false
 *         gstInvoiceNumber:
 *           type: string
 *           nullable: true
 *           description: Required when hasGst is true
 *           example: null
 *         gstBillFile:
 *           type: string
 *           nullable: true
 *           description: Required when hasGst is true. Base64 data URI (PDF/PNG/JPG/WEBP, max 5 MB) or URL
 *           example: null
 *     LendBreakdownItem:
 *       type: object
 *       properties:
 *         label:
 *           type: string
 *           example: "Greater than ₹20,000"
 *         count:
 *           type: integer
 *           example: 4
 */

/**
 * @swagger
 * /lends/request-otp:
 *   post:
 *     summary: "Step 1 — Send OTP to customer primary mobile to confirm lend"
 *     description: |
 *       Sends a 4-digit OTP to the customer's primary mobile number.
 *       The customer must already exist — create them first via `POST /lends` with `confirmed: true`.
 *       OTP expires in **5 minutes**. In development, OTP `1234` is accepted as static bypass.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [primaryMobile]
 *             properties:
 *               primaryMobile:
 *                 type: string
 *                 example: "+919876543210"
 *     responses:
 *       200:
 *         description: OTP sent to customer mobile
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 message: "OTP sent to customer mobile"
 *                 mobileNumber: "+919876543210"
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.create
 *       404:
 *         description: Customer not found
 */
router.post('/lends/request-otp', authenticateJwt, authorize('lend.create'), ...lendOtpRequestValidator, controller.requestOtp);

/**
 * @swagger
 * /lends/verify-otp:
 *   post:
 *     summary: "Step 2 — Verify OTP and create lend (returns invoice)"
 *     description: |
 *       Verifies the 4-digit OTP sent to the customer's primary mobile.
 *       On success, creates the lend record and returns invoice details with masked Aadhaar.
 *       In development, OTP `1234` is accepted as static bypass.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [primaryMobile, otp, lendData]
 *             properties:
 *               primaryMobile:
 *                 type: string
 *                 example: "+919876543210"
 *               otp:
 *                 type: string
 *                 example: "1234"
 *               lendData:
 *                 $ref: '#/components/schemas/LendData'
 *           example:
 *             primaryMobile: "+919876543210"
 *             otp: "1234"
 *             lendData:
 *               lendAmount: 3000
 *               endDate: "2026-08-02"
 *               remarks: "Autem fugiat animi"
 *               hasGst: true
 *               gstInvoiceNumber: "646123452345"
 *               gstBillFile: null
 *     responses:
 *       201:
 *         description: Lend created — invoice generated
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 message: "Invoice Generated!"
 *                 lend:
 *                   _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                   customer:
 *                     name: "Quin Chandler"
 *                     aadhaarNumber: "XXXX XXXX 7670"
 *                     primaryMobile: "+919876543210"
 *                     address1: "Repellendus Expedit, Chennai - 600001"
 *                   lendAmount: 3000
 *                   endDate: "2026-08-02T00:00:00.000Z"
 *                   remarks: "Autem fugiat animi"
 *                   gstInvoiceNumber: "646123452345"
 *                   status: "pending"
 *                   createdAt: "2025-01-01T00:00:00.000Z"
 *       400:
 *         description: Invalid or expired OTP
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.create
 *       404:
 *         description: Customer not found
 */
router.post('/lends/verify-otp', authenticateJwt, authorize('lend.create'), ...lendOtpVerifyValidator, controller.verifyOtpAndCreate);

/**
 * @swagger
 * /lends/summary:
 *   post:
 *     summary: Get lend summary and credit score for a customer
 *     description: |
 *       Returns credit score, lend counts, and lend breakdown by amount ranges.
 *
 *       **Optional flags** — each `true` flag adds its own separate array inside `lendBreakdown`:
 *       | Flag        | Effect                                              |
 *       |-------------|-----------------------------------------------------|
 *       | `totalLend` | Adds `lendBreakdown.totalLend[]` + returns all lends in `lends[]` |
 *       | `completed` | Adds `lendBreakdown.completed[]` + returns completed lends in `lends[]` |
 *       | `overdue`   | Adds `lendBreakdown.overdue[]` + returns overdue lends in `lends[]` |
 *
 *       If no flags sent → `lendBreakdown.totalLend[]` returned by default. No `lends[]` in response.
 *       If `totalLend: true` is set alongside others, all lends are returned in `lends[]`.
 *
 *       **Score Formula:** `max(0, 100 - overdue × 10)`
 *
 *       **Breakdown Ranges:**
 *       | Label                | Range             |
 *       |----------------------|-------------------|
 *       | Greater than ₹20,000 | ₹20,001+          |
 *       | Greater than ₹10,000 | ₹10,001 – ₹20,000 |
 *       | Lesser than ₹50,000  | ₹0 – ₹10,000      |
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [primaryMobile]
 *             properties:
 *               primaryMobile:
 *                 type: string
 *                 example: "+919876543210"
 *               totalLend:
 *                 type: boolean
 *                 description: Include totalLend breakdown array + all lends
 *                 example: true
 *               completed:
 *                 type: boolean
 *                 description: Include completed breakdown array + completed lends
 *                 example: true
 *               overdue:
 *                 type: boolean
 *                 description: Include overdue breakdown array + overdue lends
 *                 example: true
 *     responses:
 *       200:
 *         description: Lend summary returned
 *         content:
 *           application/json:
 *             examples:
 *               all_flags:
 *                 summary: All flags true
 *                 value:
 *                   success: true
 *                   timestamp: "2025-01-01T00:00:00.000Z"
 *                   data:
 *                     mobileNumber: "+919876543210"
 *                     customer:
 *                       name: "Quin Chandler"
 *                       aadhaarNumber: "293234567670"
 *                     creditScore: 72
 *                     scoreLabel: "Good"
 *                     totalLend: 15
 *                     completed: 11
 *                     overdue: 2
 *                     lendBreakdown:
 *                       totalLend:
 *                         - label: "Greater than ₹20,000"
 *                           count: 10
 *                         - label: "Greater than ₹10,000"
 *                           count: 3
 *                         - label: "Lesser than ₹50,000"
 *                           count: 2
 *                       completed:
 *                         - label: "Greater than ₹20,000"
 *                           count: 6
 *                         - label: "Greater than ₹10,000"
 *                           count: 3
 *                         - label: "Lesser than ₹50,000"
 *                           count: 2
 *                       overdue:
 *                         - label: "Greater than ₹20,000"
 *                           count: 1
 *                         - label: "Greater than ₹10,000"
 *                           count: 0
 *                         - label: "Lesser than ₹50,000"
 *                           count: 1
 *                     lends:
 *                       - _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                         lendAmount: 25000
 *                         status: "completed"
 *                         endDate: "2026-01-01T00:00:00.000Z"
 *                         createdAt: "2025-01-01T00:00:00.000Z"
 *               no_flags:
 *                 summary: No flags (default)
 *                 value:
 *                   success: true
 *                   timestamp: "2025-01-01T00:00:00.000Z"
 *                   data:
 *                     mobileNumber: "+919876543210"
 *                     customer:
 *                       name: "Quin Chandler"
 *                       aadhaarNumber: "293234567670"
 *                     creditScore: 72
 *                     scoreLabel: "Good"
 *                     totalLend: 15
 *                     completed: 11
 *                     overdue: 2
 *                     lendBreakdown:
 *                       totalLend:
 *                         - label: "Greater than ₹20,000"
 *                           count: 10
 *                         - label: "Greater than ₹10,000"
 *                           count: 3
 *                         - label: "Lesser than ₹50,000"
 *                           count: 2
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.read
 *       404:
 *         description: Customer not found
 */
router.post('/lends/summary', authenticateJwt, authorize('lend.read'), ...lendSummaryValidator, controller.getSummary);

/**
 * @swagger
 * /lends:
 *   post:
 *     summary: Create a lend with customer details (confirm checkbox required)
 *     description: |
 *       Creates a lend record along with customer details. `confirmed` must be `true`.
 *       If the customer does not exist (matched by primary mobile), they are auto-created.
 *       If Aadhaar is already linked to a different mobile (or vice versa), returns `409 Conflict`.
 *
 *       **For the OTP-confirmed flow:** use `POST /lends/request-otp` → `POST /lends/verify-otp`.
 *
 *       **Validation rules:**
 *       | Field | Rule |
 *       |-------|------|
 *       | `aadhaarNumber` | Exactly 12 numeric digits |
 *       | `lendAmount` | Must be > 0 |
 *       | `endDate` | Must be a future date (ISO 8601) |
 *       | `confirmed` | Must be `true` |
 *       | `gstInvoiceNumber` | Required when `hasGst: true` |
 *       | `gstBillFile` | Required when `hasGst: true` (Base64 data URI or URL, max 5 MB) |
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, aadhaarNumber, mobileNumbers, addresses, lendAmount, endDate, confirmed]
 *             properties:
 *               name:
 *                 type: string
 *                 example: "Ravi Kumar"
 *               aadhaarNumber:
 *                 type: string
 *                 example: "123456789012"
 *               mobileNumbers:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/MobileNumber'
 *               addresses:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Address'
 *               lendAmount:
 *                 type: number
 *                 example: 15000
 *               endDate:
 *                 type: string
 *                 format: date
 *                 example: "2026-01-01"
 *               remarks:
 *                 type: string
 *                 nullable: true
 *                 example: "Paint materials"
 *               hasGst:
 *                 type: boolean
 *                 description: If true, gstInvoiceNumber and gstBillFile become required
 *                 example: false
 *               gstInvoiceNumber:
 *                 type: string
 *                 nullable: true
 *                 description: Required when hasGst is true
 *               gstBillFile:
 *                 type: string
 *                 nullable: true
 *                 description: Required when hasGst is true. Base64 data URI (PDF/PNG/JPG/WEBP, max 5 MB) or URL
 *               confirmed:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Lend created successfully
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
 *                           example: "Lend created successfully"
 *                         lend:
 *                           $ref: '#/components/schemas/Lend'
 *       400:
 *         description: Validation error or confirmed not true
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.create
 *       409:
 *         description: Aadhaar linked to a different mobile number
 */
router.post('/lends', authenticateJwt, authorize('lend.create'), ...createLendValidator, controller.create);

/**
 * @swagger
 * /lends:
 *   get:
 *     summary: List lends (scoped by role)
 *     description: |
 *       Returns lends filtered by the requesting user's role.
 *
 *       | Role | Returns |
 *       |------|---------|
 *       | SUPER_ADMIN | All lends in the system |
 *       | ADMIN | All lends under their shop |
 *       | STAFF | All lends in the system |
 *       | SHOP_OWNER | Only lends they personally created |
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of lends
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
 *                           example: "Lends fetched successfully"
 *                         lends:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/Lend'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.read
 */
router.get('/lends', authenticateJwt, authorize('lend.read'), controller.getAll);

/**
 * @swagger
 * /lends/{id}:
 *   get:
 *     summary: Get lend by ID
 *     description: |
 *       SHOP_OWNER can only fetch their own lends.
 *       ADMIN can only fetch lends within their shop.
 *       SUPER_ADMIN and STAFF can fetch any lend.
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
 *                           example: "Lend fetched successfully"
 *                         lend:
 *                           $ref: '#/components/schemas/Lend'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission or out-of-scope lend
 *       404:
 *         description: Lend not found
 */
router.get('/lends/:id', authenticateJwt, authorize('lend.read'), ...mongoIdParamValidator, controller.getById);

module.exports = router;
