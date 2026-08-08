const express = require('express');
const router = express.Router();
const auditLogController = require('../controllers/auditLog.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');

/**
 * @swagger
 * tags:
 *   name: Audit Logs
 *   description: System audit trail — SUPER_ADMIN only
 */

/**
 * @swagger
 * /audit-logs:
 *   get:
 *     summary: Get all audit logs
 *     description: |
 *       Returns paginated audit logs with optional filters.
 *       **Requires:** Bearer token + `SUPER_ADMIN` role.
 *
 *       **Filterable by:**
 *       - `userId` — filter by who performed the action
 *       - `module` — `auth`, `user`, `shop`, `role`, `permission`, `lend`, `credit_score`
 *       - `action` — `create`, `update`, `delete`, `login`, `logout`, `register`, `forgot_password`, `reset_password`, `change_password`, `settings_update`, `status_change`, `permission_change`, `otp_request`, `credit_score_view`
 *       - `from` / `to` — ISO 8601 date range (e.g. `2025-01-01`)
 *       - `page` / `limit` — pagination (default: page=1, limit=20)
 *     tags: [Audit Logs]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *         example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *       - in: query
 *         name: module
 *         schema:
 *           type: string
 *           enum: [auth, user, shop, role, permission, lend, credit_score]
 *         description: Filter by module
 *         example: auth
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *           enum: [create, update, delete, login, logout, register, forgot_password, reset_password, change_password, settings_update, status_change, permission_change, otp_request, credit_score_view]
 *         description: Filter by action type
 *         example: login
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date (ISO 8601)
 *         example: "2025-01-01"
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: End date (ISO 8601)
 *         example: "2025-12-31"
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         example: 20
 *     responses:
 *       200:
 *         description: Paginated audit logs
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 message: "Audit logs fetched successfully"
 *                 logs:
 *                   - _id: "64f1a2b3c4d5e6f7a8b9c0d1"
 *                     userId:
 *                       _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *                       name: "Selvam Kumar"
 *                       mobileNumbers:
 *                         - number: "+11000000030"
 *                           isPrimary: true
 *                     action: "login"
 *                     module: "auth"
 *                     oldData: null
 *                     newData:
 *                       username: "selvam_shopowner"
 *                     ipAddress: "::1"
 *                     createdAt: "2025-01-01T10:00:00.000Z"
 *                 pagination:
 *                   total: 100
 *                   page: 1
 *                   limit: 20
 *                   totalPages: 5
 *       401:
 *         description: Unauthorized — Bearer token required
 *       403:
 *         description: Forbidden — SUPER_ADMIN only
 */
router.get('/audit-logs', authenticateJwt, authorize('audit_log.read'), auditLogController.getAll.bind(auditLogController));

module.exports = router;
