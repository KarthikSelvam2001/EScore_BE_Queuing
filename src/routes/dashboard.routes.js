const express = require('express');
const router = express.Router();
const { getDashboard } = require('../controllers/dashboard.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');

/**
 * @swagger
 * tags:
 *   name: Dashboard
 *   description: Role-scoped dashboard stats — requires `dashboard.read` permission
 */

/**
 * @swagger
 * /dashboard:
 *   get:
 *     summary: Get dashboard stats (scoped by role)
 *     description: |
 *       Returns stats scoped to the logged-in user's role and hierarchy.
 *
 *       **Response fields by role:**
 *
 *       | Field             | SUPER_ADMIN | ADMIN | STAFF | SHOP_OWNER | USER |
 *       |-------------------|:-----------:|:-----:|:-----:|:----------:|:----:|
 *       | `totalAdmins`     | ✅          | —     | —     | —          | —    |
 *       | `totalStaff`      | ✅          | ✅    | —     | —          | —    |
 *       | `totalShopOwners` | ✅          | ✅    | ✅    | —          | —    |
 *       | `totalCustomers`  | ✅          | ✅    | ✅    | ✅         | —    |
 *       | `lends`           | ✅          | ✅    | ✅    | ✅         | ✅   |
 *       | `dueToday`        | ✅          | ✅    | ✅    | ✅         | ✅   |
 *
 *       **`lends` object:**
 *       - `total` — total lend count
 *       - `pending` — pending lend count
 *       - `closed` — closed (fully paid) lend count
 *       - `overdue` — overdue lend count
 *       - `totalAmount` — sum of all lendAmounts (₹)
 *       - `totalPaid` — sum of all active payments (₹)
 *       - `pendingAmount` — totalAmount - totalPaid (₹) — maps to UI "Pending ₹6.2L"
 *
 *       **`dueToday`** — lends with `endDate` = today and status `pending` or `overdue` (max 50, overdue first)
 *
 *       **`totalCustomers` scoping:**
 *       - `SUPER_ADMIN` — all customers in the system
 *       - `ADMIN` / `STAFF` — distinct customers from lends under their shop hierarchy
 *       - `SHOP_OWNER` — distinct customers from lends they created
 *
 *       **Hierarchy scoping:**
 *       - `SUPER_ADMIN` — all data system-wide
 *       - `ADMIN` — staff/shopOwners they created; lends under their shop hierarchy
 *       - `STAFF` — shopOwners they created; lends under shops of SHOP_OWNERs they created
 *       - `SHOP_OWNER` — customers from their lends; lends they created
 *       - `USER` — only their own lends via customer record
 *     tags: [Dashboard]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data returned
 *         content:
 *           application/json:
 *             examples:
 *               super_admin:
 *                 summary: SUPER_ADMIN response
 *                 value:
 *                   success: true
 *                   timestamp: "2025-01-01T00:00:00.000Z"
 *                   data:
 *                     message: "Dashboard fetched successfully"
 *                     totalAdmins: 12
 *                     totalStaff: 34
 *                     totalShopOwners: 8
 *                     totalCustomers: 245
 *                     lends:
 *                       total: 520
 *                       pending: 180
 *                       closed: 290
 *                       overdue: 50
 *                       totalAmount: 1850000
 *                       totalPaid: 1230000
 *                       pendingAmount: 620000
 *                     dueToday:
 *                       - lendId: "LND000012"
 *                         customerId:
 *                           name: "Ravi Kumar"
 *                           mobileNumbers: [{number: "9876543210", isPrimary: true}]
 *                         status: "pending"
 *                         lendAmount: 5000
 *                         endDate: "2026-08-21T00:00:00.000Z"
 *               admin:
 *                 summary: ADMIN response
 *                 value:
 *                   success: true
 *                   timestamp: "2025-01-01T00:00:00.000Z"
 *                   data:
 *                     message: "Dashboard fetched successfully"
 *                     totalStaff: 34
 *                     totalShopOwners: 8
 *                     totalCustomers: 245
 *                     lends:
 *                       total: 520
 *                       pending: 180
 *                       closed: 290
 *                       overdue: 50
 *                       totalAmount: 1850000
 *                       totalPaid: 1230000
 *                       pendingAmount: 620000
 *                     dueToday:
 *                       - lendId: "LND000015"
 *                         customerId:
 *                           name: "Selvam Kumar"
 *                           mobileNumbers: [{number: "9876540001", isPrimary: true}]
 *                         status: "pending"
 *                         lendAmount: 8000
 *                         endDate: "2026-08-21T00:00:00.000Z"
 *               staff:
 *                 summary: STAFF response
 *                 value:
 *                   success: true
 *                   timestamp: "2025-01-01T00:00:00.000Z"
 *                   data:
 *                     message: "Dashboard fetched successfully"
 *                     totalShopOwners: 8
 *                     totalCustomers: 245
 *                     lends:
 *                       total: 520
 *                       pending: 180
 *                       closed: 290
 *                       overdue: 50
 *                       totalAmount: 1850000
 *                       totalPaid: 1230000
 *                       pendingAmount: 620000
 *                     dueToday:
 *                       - lendId: "LND000018"
 *                         customerId:
 *                           name: "Mahan Raj"
 *                           mobileNumbers: [{number: "9876540002", isPrimary: true}]
 *                         status: "overdue"
 *                         lendAmount: 12000
 *                         endDate: "2026-08-21T00:00:00.000Z"
 *               shop_owner:
 *                 summary: SHOP_OWNER response
 *                 value:
 *                   success: true
 *                   timestamp: "2025-01-01T00:00:00.000Z"
 *                   data:
 *                     message: "Dashboard fetched successfully"
 *                     totalCustomers: 245
 *                     lends:
 *                       total: 520
 *                       pending: 180
 *                       closed: 290
 *                       overdue: 50
 *                       totalAmount: 1850000
 *                       totalPaid: 1230000
 *                       pendingAmount: 620000
 *                     dueToday:
 *                       - lendId: "LND000012"
 *                         customerId:
 *                           name: "Ravi Kumar"
 *                           mobileNumbers: [{number: "9876543210", isPrimary: true}]
 *                         status: "overdue"
 *                         lendAmount: 5000
 *                         endDate: "2026-08-21T00:00:00.000Z"
 *               user:
 *                 summary: USER response
 *                 value:
 *                   success: true
 *                   timestamp: "2025-01-01T00:00:00.000Z"
 *                   data:
 *                     message: "Dashboard fetched successfully"
 *                     lends:
 *                       total: 5
 *                       pending: 2
 *                       closed: 2
 *                       overdue: 1
 *                       totalAmount: 45000
 *                       totalPaid: 30000
 *                       pendingAmount: 15000
 *                     dueToday: []
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission dashboard.read
 */
router.get('/dashboard', authenticateJwt, authorize('dashboard.read'), getDashboard);

module.exports = router;
