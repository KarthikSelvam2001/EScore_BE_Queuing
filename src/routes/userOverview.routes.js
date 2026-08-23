const express = require('express');
const router = express.Router();
const userOverviewController = require('../controllers/userOverview.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const { mongoIdParamValidator } = require('../validators/user.validator');

/**
 * @swagger
 * /users/{id}/overview:
 *   get:
 *     summary: Get user profile + role-scoped stats overview
 *     description: |
 *       Returns the target user's profile details and role-scoped statistics.
 *
 *       **Profile fields:** name, roleCode, isActive, mobileNumbers, aadhaarNumber, aadhaar, createdBy, createdAt, addresses
 *
 *       **Amount Breakdown:** totalAmount, totalPaid (paidAmount), pendingAmount
 *
 *       **Stats by role:**
 *       | Target Role  | Stats returned                                              |
 *       |--------------|-------------------------------------------------------------|
 *       | `ADMIN`      | totalStaff, totalShopOwners, totalCustomers, lend stats     |
 *       | `STAFF`      | totalShopOwners, totalCustomers, lend stats                 |
 *       | `SHOP_OWNER` | totalCustomers, lend stats                                  |
 *       | `USER`       | lend stats only                                             |
 *
 *       **Lend stats:** total, pending, closed, overdue, totalAmount, totalPaid, pendingAmount
 *     tags: [Users]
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
 *         description: User overview fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "User overview fetched successfully"
 *                 profile:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     name:
 *                       type: string
 *                     roleCode:
 *                       type: string
 *                       example: "ADMIN"
 *                     roleName:
 *                       type: string
 *                       example: "Admin"
 *                     isActive:
 *                       type: boolean
 *                     mobileNumbers:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           number:
 *                             type: string
 *                           isPrimary:
 *                             type: boolean
 *                     aadhaarNumber:
 *                       type: string
 *                       nullable: true
 *                     addresses:
 *                       type: array
 *                     createdBy:
 *                       type: object
 *                       nullable: true
 *                       properties:
 *                         _id:
 *                           type: string
 *                         name:
 *                           type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                 stats:
 *                   type: object
 *                   properties:
 *                     totalStaff:
 *                       type: integer
 *                       description: "ADMIN only"
 *                     totalShopOwners:
 *                       type: integer
 *                       description: "ADMIN and STAFF only"
 *                     totalCustomers:
 *                       type: integer
 *                       description: "ADMIN, STAFF, SHOP_OWNER only"
 *                     lends:
 *                       type: object
 *                       properties:
 *                         total:
 *                           type: integer
 *                         pending:
 *                           type: integer
 *                         closed:
 *                           type: integer
 *                         overdue:
 *                           type: integer
 *                         totalAmount:
 *                           type: number
 *                         totalPaid:
 *                           type: number
 *                         pendingAmount:
 *                           type: number
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission user.read
 *       404:
 *         description: User not found
 */
router.get('/users/:id/overview', authenticateJwt, authorize('user.read'), ...mongoIdParamValidator, (req, res, next) => userOverviewController.getOverview(req, res, next));

module.exports = router;
