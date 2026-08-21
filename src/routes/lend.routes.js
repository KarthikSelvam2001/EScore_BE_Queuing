const express = require('express');
const router = express.Router();
const controller = require('../controllers/lend.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const {
  createLendValidator,
  mongoIdParamValidator,
  mobileParamValidator,
  lendOtpRequestValidator,
  lendOtpVerifyValidator,
  lendSummaryValidator,
} = require('../validators/lend.validator');
const { uploadGstBill } = require('../middleware/upload.middleware');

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
 *     **Customer mobile role restriction (all create endpoints):**
 *     The `primaryMobile` / `mobileNumbers[isPrimary]` in the request is checked against existing user accounts.
 *     | Customer mobile belongs to | Allowed? |
 *     |----------------------------|----------|
 *     | No account (new customer)  | ✅ Yes   |
 *     | USER role                  | ✅ Yes   |
 *     | SHOP_OWNER / ADMIN / STAFF / SUPER_ADMIN | ❌ 403 |
 *
 *     **Access control for GET /lends:**
 *     | Role        | Returns                                                        |
 *     |-------------|----------------------------------------------------------------|
 *     | SUPER_ADMIN | All lends in the system                                        |
 *     | ADMIN       | Lends under their shops + shops of STAFFs they created         |
 *     | STAFF       | Lends under shops of SHOP_OWNERs they created                  |
 *     | SHOP_OWNER  | Only lends they personally created                             |
 *     | USER        | Only lends belonging to their customer record                  |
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
 *         lendId:
 *           type: string
 *           description: Human-readable lend ID — auto-generated (LND + 6 digits)
 *           example: "LND000001"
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
 *             addresses:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Address'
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
 *           type: object
 *           nullable: true
 *           properties:
 *             _id:
 *               type: string
 *             name:
 *               type: string
 *               example: "Selvam Traders"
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
 *           example: "GST20250001"
 *         gstBillFile:
 *           type: string
 *           nullable: true
 *           description: Full URL to GST bill file
 *           example: "http://localhost:3000/uploads/gst-bills/uuid.pdf"
 *         confirmed:
 *           type: boolean
 *           example: true
 *         status:
 *           type: string
 *           enum: [pending, closed, overdue]
 *           example: "pending"
 *           description: |
 *             - `pending` — balance remaining
 *             - `closed` — auto-set when totalPaid >= lendAmount
 *             - `overdue` — manually set when past endDate
 *         total:
 *           type: number
 *           description: Alias for lendAmount (for UI display)
 *           example: 5000
 *         totalPaid:
 *           type: number
 *           description: Sum of all active (non-deleted) payments
 *           example: 4500
 *         balance:
 *           type: number
 *           description: lendAmount - totalPaid
 *           example: 500
 *         payments:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               _id:
 *                 type: string
 *               amount:
 *                 type: number
 *                 example: 2000
 *               remarks:
 *                 type: string
 *                 nullable: true
 *                 example: "First instalment"
 *               paidAt:
 *                 type: string
 *                 format: date-time
 *                 example: "2026-02-10T10:30:00.000Z"
 *               paidBy:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                   name:
 *                     type: string
 *                   mobileNumbers:
 *                     type: array
 *                     items:
 *                       $ref: '#/components/schemas/MobileNumber'
 *               isDeleted:
 *                 type: boolean
 *                 example: false
 *               deletedBy:
 *                 nullable: true
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                   name:
 *                     type: string
 *               deletedAt:
 *                 type: string
 *                 nullable: true
 *                 format: date-time
 *         isDeleted:
 *           type: boolean
 *           example: false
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
 *           description: Required when hasGst is true. File path returned after upload.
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
 *     summary: "Step 1 — Send OTP to customer with lend details"
 *     description: |
 *       Send as `multipart/form-data`. `lendData` must be JSON stringified.
 *       OTP expires in **5 minutes**. Static bypass OTP `1234` works in development.
 *
 *       If customer does not exist, also pass `name`, `aadhaarNumber`, and optionally `addresses`.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [primaryMobile, lendData]
 *             properties:
 *               primaryMobile:
 *                 type: string
 *                 example: "9999999999"
 *               name:
 *                 type: string
 *                 example: "Ravi Kumar"
 *               aadhaarNumber:
 *                 type: string
 *                 example: "123456789012"
 *               addresses:
 *                 type: string
 *                 description: JSON stringified array
 *               lendData:
 *                 type: string
 *                 description: JSON stringified LendData object
 *                 example: '{"lendAmount":15000,"endDate":"2026-01-01","hasGst":true,"gstInvoiceNumber":"GST001"}'
 *               gstBillFile:
 *                 type: string
 *                 format: binary
 *                 description: PDF or image file (max 500 KB), required when hasGst is true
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
 *                 mobileNumber: "9999999999"
 *                 isNewCustomer: false
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: |
 *           - Missing permission `lend.create`
 *           - Customer mobile belongs to SHOP_OWNER / ADMIN / STAFF / SUPER_ADMIN
 *       404:
 *         description: Customer not found and name/aadhaarNumber not provided
 */
router.post('/lends/request-otp', authenticateJwt, authorize('lend.create'), uploadGstBill, ...lendOtpRequestValidator, controller.requestOtp);

/**
 * @swagger
 * /lends/verify-otp:
 *   post:
 *     summary: "Step 2 — Verify OTP and create lend (returns invoice)"
 *     description: |
 *       Shop owner enters the OTP received from the customer.
 *       Lend data from Step 1 is retrieved and the lend is created.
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
 *             required: [primaryMobile, otp]
 *             properties:
 *               primaryMobile:
 *                 type: string
 *                 example: "9999999999"
 *               otp:
 *                 type: string
 *                 example: "1234"
 *           example:
 *             primaryMobile: "9999999999"
 *             otp: "1234"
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
 *                   lendId: "LND000001"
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
 *         description: |
 *           - Missing permission `lend.create`
 *           - Customer mobile belongs to SHOP_OWNER / ADMIN / STAFF / SUPER_ADMIN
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
 *       | `closed`    | Adds `lendBreakdown.closed[]` + returns closed lends in `lends[]` |
 *       | `overdue`   | Adds `lendBreakdown.overdue[]` + returns overdue lends in `lends[]` |
 *
 *       If no flags sent → `lendBreakdown.totalLend[]` returned by default. No `lends[]` in response.
 *       If `totalLend: true` is set alongside others, all lends are returned in `lends[]`.
 *
 *       **Score Formula (summary):** `max(0, 100 - overdue × 10)`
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
 *               closed:
 *                 type: boolean
 *                 description: Include closed breakdown array + closed lends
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
 *                     closed: 11
 *                     overdue: 2
 *                     lendBreakdown:
 *                       totalLend:
 *                         - label: "Greater than ₹20,000"
 *                           count: 10
 *                         - label: "Greater than ₹10,000"
 *                           count: 3
 *                         - label: "Lesser than ₹50,000"
 *                           count: 2
 *                       closed:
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
 *                         status: "closed"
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
 *                     closed: 11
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
 *     summary: Create a lend directly (no OTP, confirm required)
 *     description: |
 *       Send as `multipart/form-data`. Array fields must be JSON stringified.
 *       `confirmed` must be `true`. Auto-creates customer if not found by primary mobile.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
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
 *                 type: string
 *                 description: JSON stringified array
 *                 example: '[{"number":"9876543210","isPrimary":true}]'
 *               addresses:
 *                 type: string
 *                 description: JSON stringified array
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
 *               hasGst:
 *                 type: string
 *                 enum: [true, false]
 *                 example: "false"
 *               gstInvoiceNumber:
 *                 type: string
 *                 nullable: true
 *                 description: Required when hasGst is true
 *               gstBillFile:
 *                 type: string
 *                 format: binary
 *                 description: PDF or image file (max 500 KB), required when hasGst is true
 *               confirmed:
 *                 type: string
 *                 enum: [true]
 *                 example: "true"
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
 *         description: |
 *           - Missing permission `lend.create`
 *           - Customer mobile belongs to SHOP_OWNER / ADMIN / STAFF / SUPER_ADMIN
 *       409:
 *         description: Aadhaar linked to a different mobile number
 */
router.post('/lends', authenticateJwt, authorize('lend.create'), uploadGstBill, ...createLendValidator, controller.create);

/**
 * @swagger
 * /lends:
 *   get:
 *     summary: List lends (scoped by role)
 *     description: |
 *       Returns lends filtered by the requesting user's role.
 *
 *       | Role        | Returns                                                        |
 *       |-------------|----------------------------------------------------------------|
 *       | SUPER_ADMIN | All lends in the system                                        |
 *       | ADMIN       | Lends under their shops + shops of STAFFs they created         |
 *       | STAFF       | Lends under shops of SHOP_OWNERs they created                  |
 *       | SHOP_OWNER  | Only lends they personally created                             |
 *       | USER        | Only lends belonging to their customer record                  |
 *     tags: [Lends]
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
 *         description: Search by customer name, mobile number, or aadhaar number
 *         example: "Ravi"
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, closed, overdue]
 *         description: Filter by lend status
 *       - in: query
 *         name: hasGst
 *         schema:
 *           type: string
 *           enum: [true, false]
 *         description: Filter by GST flag
 *       - in: query
 *         name: isDeleted
 *         schema:
 *           type: string
 *           enum: [false, true, all]
 *           default: "false"
 *         description: Filter by deleted status
 *     responses:
 *       200:
 *         description: Paginated list of lends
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
 *                         pagination:
 *                           $ref: '#/components/schemas/Pagination'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.read
 */
router.get('/lends', authenticateJwt, authorize('lend.read'), controller.getAll);

/**
 * @swagger
 * /lends/customer/{mobile}:
 *   get:
 *     summary: Get customer profile + all their lends by primary mobile
 *     description: |
 *       Returns customer basic details **once** at the top, followed by a slim list of all their lends.
 *       Each lend contains only lend-specific fields — customer details are not repeated per lend.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: mobile
 *         required: true
 *         schema:
 *           type: string
 *         example: "9876543210"
 *     responses:
 *       200:
 *         description: Customer profile and lends returned
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 customer:
 *                   name: "Ravi Kumar"
 *                   aadhaarNumber: "123456789012"
 *                   mobileNumbers:
 *                     - number: "9876543210"
 *                       isPrimary: true
 *                   addresses:
 *                     - address: "12 Main St"
 *                       city: "Chennai"
 *                       pincode: "600001"
 *                       state: "TN"
 *                 lends:
 *                   - _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                     lendAmount: 15000
 *                     endDate: "2026-01-01T00:00:00.000Z"
 *                     status: "pending"
 *                     remarks: "Paint materials"
 *                     hasGst: true
 *                     gstInvoiceNumber: "GST20250001"
 *                     gstBillFile: "uploads/bill.pdf"
 *                     createdAt: "2025-01-01T00:00:00.000Z"
 *                   - _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                     lendAmount: 8000
 *                     endDate: "2025-09-01T00:00:00.000Z"
 *                     status: "closed"
 *                     remarks: null
 *                     hasGst: false
 *                     gstInvoiceNumber: null
 *                     gstBillFile: null
 *                     createdAt: "2025-03-01T00:00:00.000Z"
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.read
 *       404:
 *         description: Customer not found
 */
router.get('/lends/customer/:mobile', authenticateJwt, authorize('lend.read'), ...mobileParamValidator, controller.getByCustomerMobile);

/**
 * @swagger
 * /lends/{id}:
 *   get:
 *     summary: Get lend by ID
 *     description: |
 *       Returns a single lend by ID. Access is scoped by role:
 *
 *       | Role        | Access                                                        |
 *       |-------------|---------------------------------------------------------------|
 *       | SUPER_ADMIN | Any lend                                                      |
 *       | ADMIN       | Only if lend's shopId is within their shop hierarchy          |
 *       | STAFF       | Only if lend's shopId belongs to a SHOP_OWNER they created    |
 *       | SHOP_OWNER  | Only if createdBy matches their userId                        |
 *       | USER        | Only if customerId matches their primary mobile               |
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

/**
 * @swagger
 * /lends/{id}:
 *   delete:
 *     summary: Soft delete a lend (sets isDeleted=true)
 *     description: |
 *       Deleted lends are excluded from all GET responses by default.
 *       Only SUPER_ADMIN, ADMIN, and STAFF can delete lends.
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
 *         description: Lend deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.delete or insufficient role
 *       404:
 *         description: Lend not found
 */
router.delete('/lends/:id', authenticateJwt, authorize('lend.delete'), ...mongoIdParamValidator, controller.remove);

/**
 * @swagger
 * /lends/{id}/payments/request-otp:
 *   post:
 *     summary: "Step 1 — Send OTP to customer with payment amount"
 *     description: |
 *       Validates `amount` and stores `amount`, `remarks`, `paidAt` as `pendingPayment` on the customer.
 *       Sends a 4-digit OTP to the customer's primary mobile number.
 *       OTP expires in **5 minutes**. Static bypass OTP `1234` works in development.
 *
 *       **Validations at this step:**
 *       - Lend must exist and not be `closed`
 *       - `amount` must be > 0 and <= remaining balance
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Lend ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount:
 *                 type: number
 *                 description: Payment amount — must be > 0 and <= remaining balance
 *                 example: 2000
 *               remarks:
 *                 type: string
 *                 nullable: true
 *                 example: "First instalment"
 *               paidAt:
 *                 type: string
 *                 format: date-time
 *                 description: Payment datetime (defaults to now if not provided)
 *                 example: "2026-02-10T10:30:00.000Z"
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
 *                 mobileNumber: "9876540000"
 *                 amount: 2000
 *       400:
 *         description: |
 *           - Lend is already closed
 *           - Amount must be greater than 0
 *           - Amount exceeds remaining balance
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.update
 *       404:
 *         description: Lend or customer not found
 */
router.post('/lends/:id/payments/request-otp', authenticateJwt, authorize('lend.update'), ...mongoIdParamValidator, controller.requestPaymentOtp);

/**
 * @swagger
 * /lends/{id}/payments/verify-otp:
 *   post:
 *     summary: "Step 2 — Verify OTP and create payment"
 *     description: |
 *       Verifies the OTP sent in Step 1. On success:
 *       - Clears OTP and `pendingPayment` from customer
 *       - Creates payment using the `amount`/`remarks`/`paidAt` stored in Step 1
 *       - Auto-closes lend if `totalPaid >= lendAmount`
 *
 *       Only `otp` is required — amount/remarks/paidAt come from `pendingPayment` stored in Step 1.
 *       In development, OTP `1234` is accepted as static bypass.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Lend ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [otp]
 *             properties:
 *               otp:
 *                 type: string
 *                 description: "4-digit OTP received by customer (dev bypass: 1234)"
 *                 example: "1234"
 *     responses:
 *       201:
 *         description: OTP verified — payment created
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 message: "Payment added successfully"
 *                 lend:
 *                   _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                   lendId: "LND000001"
 *                   lendAmount: 5000
 *                   total: 5000
 *                   totalPaid: 2000
 *                   balance: 3000
 *                   status: "pending"
 *                   payments:
 *                     - _id: "64f1a2b3c4d5e6f7a8b9c0e1"
 *                       amount: 2000
 *                       remarks: "First instalment"
 *                       paidAt: "2026-02-10T10:30:00.000Z"
 *                       paidBy:
 *                         _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                         name: "Admin User"
 *                       isDeleted: false
 *                       deletedBy: null
 *                       deletedAt: null
 *       400:
 *         description: |
 *           - Invalid or expired OTP
 *           - No pending payment found (call request-otp first)
 *           - Amount exceeds remaining balance
 *           - Lend is already closed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.update
 *       404:
 *         description: Lend or customer not found
 */
router.post('/lends/:id/payments/verify-otp', authenticateJwt, authorize('lend.update'), ...mongoIdParamValidator, controller.verifyPaymentOtp);

/**
 * @swagger
 * /lends/{id}/payments:
 *   post:
 *     summary: Add a payment directly (no OTP — admin/staff use)
 *     description: |
 *       Adds a payment entry under the lend. `amount` must not exceed the remaining balance.
 *       `paidBy` is automatically set to the logged-in user.
 *
 *       Response includes updated `payments[]`, `totalPaid`, and `balance` virtuals.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Lend ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount:
 *                 type: number
 *                 description: Payment amount — must not exceed remaining balance
 *                 example: 2000
 *               remarks:
 *                 type: string
 *                 nullable: true
 *                 example: "First instalment"
 *               paidAt:
 *                 type: string
 *                 format: date-time
 *                 description: Payment datetime (defaults to now if not provided)
 *                 example: "2026-02-10T10:30:00.000Z"
 *     responses:
 *       201:
 *         description: Payment added successfully
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 message: "Payment added successfully"
 *                 lend:
 *                   _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                   lendId: "LND000001"
 *                   lendAmount: 5000
 *                   totalPaid: 2000
 *                   balance: 3000
 *                   payments:
 *                     - _id: "64f1a2b3c4d5e6f7a8b9c0e1"
 *                       amount: 2000
 *                       remarks: "First instalment"
 *                       paidAt: "2026-02-10T10:30:00.000Z"
 *                       paidBy:
 *                         _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                         name: "Admin User"
 *                       isDeleted: false
 *       400:
 *         description: |
 *           - Amount exceeds remaining balance
 *           - Amount must be greater than 0
 *           - Lend is already closed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.update
 *       404:
 *         description: Lend not found
 */
router.post('/lends/:id/payments', authenticateJwt, authorize('lend.update'), ...mongoIdParamValidator, controller.addPayment);

/**
 * @swagger
 * /lends/{id}/payments/{paymentId}:
 *   put:
 *     summary: Update a payment entry
 *     description: |
 *       Updates `amount`, `remarks`, or `paidAt` of an existing active payment.
 *       `paidBy` is updated to the logged-in user (who made the edit).
 *       Amount is re-validated against balance excluding this payment.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Lend ID
 *       - in: path
 *         name: paymentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Payment subdocument ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount:
 *                 type: number
 *                 example: 1500
 *               remarks:
 *                 type: string
 *                 nullable: true
 *                 example: "Corrected amount"
 *               paidAt:
 *                 type: string
 *                 format: date-time
 *                 example: "2026-03-15T14:00:00.000Z"
 *     responses:
 *       200:
 *         description: Payment updated successfully
 *       400:
 *         description: |
 *           - Amount exceeds remaining balance
 *           - Amount must be greater than 0
 *           - Lend is already closed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.update
 *       404:
 *         description: Lend or payment not found
 */
router.put('/lends/:id/payments/:paymentId', authenticateJwt, authorize('lend.update'), controller.updatePayment);

/**
 * @swagger
 * /lends/{id}/payments/{paymentId}:
 *   delete:
 *     summary: Soft delete a payment entry
 *     description: |
 *       Marks a payment as deleted (`isDeleted: true`). Records `deletedBy` (logged-in user) and `deletedAt`.
 *       Deleted payments are excluded from `totalPaid` and `balance` calculations.
 *       The payment record is retained in the array for audit purposes.
 *     tags: [Lends]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Lend ID
 *       - in: path
 *         name: paymentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Payment subdocument ID
 *     responses:
 *       200:
 *         description: Payment deleted successfully
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 message: "Payment deleted successfully"
 *                 lend:
 *                   _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                   lendId: "LND000001"
 *                   lendAmount: 5000
 *                   totalPaid: 0
 *                   balance: 5000
 *                   payments:
 *                     - _id: "64f1a2b3c4d5e6f7a8b9c0e1"
 *                       amount: 2000
 *                       isDeleted: true
 *                       deletedBy:
 *                         _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                         name: "Admin User"
 *                       deletedAt: "2026-05-01T10:00:00.000Z"
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission lend.update
 *       404:
 *         description: Lend or payment not found
 */
router.delete('/lends/:id/payments/:paymentId', authenticateJwt, authorize('lend.update'), controller.deletePayment);

module.exports = router;
