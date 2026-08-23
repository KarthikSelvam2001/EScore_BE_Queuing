const express = require('express');
const router = express.Router();
const helpQueryController = require('../controllers/helpQuery.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { body, param, validationResult } = require('express-validator');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS } = require('../utils/constants');

const handle = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res.status(HTTP_STATUS.BAD_REQUEST).json(ApiResponse.error(errors.array()[0].msg));
  next();
};

const mongoIdParam = [
  param('id').isMongoId().withMessage('Invalid ID'),
  handle,
];

const createValidator = [
  body('message').trim().notEmpty().withMessage('Message is required'),
  body('recipientRoles').optional().isArray().withMessage('recipientRoles must be an array'),
  body('recipientRoles.*').optional().isIn(['STAFF', 'ADMIN']).withMessage('recipientRoles values must be STAFF or ADMIN'),
  handle,
];

/**
 * @swagger
 * tags:
 *   name: Help Queries
 *   description: |
 *     Help query system — any authenticated user can raise a query to their hierarchy superiors.
 *     SUPER_ADMIN always receives every query automatically.
 *
 *     **Recipient rules per role:**
 *     | Role         | `recipientRoles` field | Auto recipients                                    |
 *     |--------------|------------------------|-------------------------------------------------|
 *     | `USER`       | Not allowed            | SHOP_OWNER → STAFF → ADMIN up chain + SUPER_ADMIN |
 *     | `ADMIN`      | Not allowed            | SUPER_ADMIN only                                |
 *     | `STAFF`      | Not allowed            | ADMIN creator + SUPER_ADMIN                     |
 *     | `SHOP_OWNER` | Required (min 1)       | SUPER_ADMIN auto + selected STAFF/ADMIN         |
 *
 *     **Visibility:**
 *     | Role         | Visible queries                                      |
 *     |--------------|------------------------------------------------------|
 *     | `SUPER_ADMIN`| All queries in the system                            |
 *     | `ADMIN`      | Queries they raised + queries sent to them           |
 *     | `STAFF`      | Queries they raised + queries sent to them           |
 *     | `SHOP_OWNER` | Queries they raised + queries sent to them           |
 *     | `USER`       | Queries they raised + queries sent to them           |
 *
 *     **Read tracking:** Each recipient has an individual `readAt` timestamp.
 *     SUPER_ADMIN has a separate `superAdminRead` field.
 */

/**
 * @swagger
 * /help-queries/recipients:
 *   get:
 *     summary: Get available recipients for raising a query
 *     description: |
 *       **SHOP_OWNER only** — returns the STAFF and/or ADMIN users from their creator hierarchy that can be selected as recipients.
 *       Other roles (USER, ADMIN, STAFF) will receive an empty array since their recipients are fully auto-assigned.
 *       SUPER_ADMIN always receives every query automatically and does not appear in this list.
 *     tags: [Help Queries]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Recipients fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 recipients:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                       name:
 *                         type: string
 *                       roleCode:
 *                         type: string
 *                       roleName:
 *                         type: string
 *       401:
 *         description: Unauthorized
 */
router.get('/help-queries/recipients', authenticateJwt, (req, res, next) => helpQueryController.getAvailableRecipients(req, res, next));

/**
 * @swagger
 * /help-queries/unread-count:
 *   get:
 *     summary: Get unread query count for the logged-in user
 *     tags: [Help Queries]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Unread count fetched
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 unreadCount:
 *                   type: integer
 *                   example: 5
 *       401:
 *         description: Unauthorized
 */
router.get('/help-queries/unread-count', authenticateJwt, (req, res, next) => helpQueryController.getUnreadCount(req, res, next));

/**
 * @swagger
 * /help-queries:
 *   post:
 *     summary: Raise a help query
 *     description: |
 *       **Recipient rules by role:**
 *
 *       | Role         | `recipientRoles` field | Behaviour                                          |
 *       |--------------|------------------------|----------------------------------------------------|
 *       | `USER`       | Must NOT send          | Auto: SHOP_OWNER → STAFF → ADMIN up chain + SUPER_ADMIN |
 *       | `ADMIN`      | Must NOT send          | Auto: SUPER_ADMIN only                             |
 *       | `STAFF`      | Must NOT send          | Auto: ADMIN creator + SUPER_ADMIN                  |
 *       | `SHOP_OWNER` | Required (min 1)       | Must send `["STAFF"]`, `["ADMIN"]`, or `["STAFF","ADMIN"]`. Backend resolves actual users from hierarchy. SUPER_ADMIN auto-included. |
 *
 *       **Errors:**
 *       - `400` if USER/ADMIN/STAFF sends `recipientRoles`
 *       - `400` if SHOP_OWNER omits `recipientRoles` or sends empty array
 *       - `400` if SHOP_OWNER sends invalid role values (only STAFF/ADMIN allowed)
 *       - `400` if no hierarchy superior found for the selected role
 *     tags: [Help Queries]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [message]
 *             properties:
 *               message:
 *                 type: string
 *                 example: "I am unable to create a lend for customer 9876543210"
 *               recipientRoles:
 *                 type: array
 *                 description: |
 *                   **SHOP_OWNER only — required, min 1.**
 *                   Send role codes to notify. Backend auto-resolves the actual STAFF/ADMIN users from your hierarchy.
 *                   Other roles must NOT send this field — recipients are fully auto-assigned.
 *                 items:
 *                   type: string
 *                   enum: [STAFF, ADMIN]
 *                 example: ["STAFF", "ADMIN"]
 *     responses:
 *       201:
 *         description: Help query raised successfully
 *       400:
 *         description: Validation error or invalid recipient
 *       401:
 *         description: Unauthorized
 */
router.post('/help-queries', authenticateJwt, ...createValidator, (req, res, next) => helpQueryController.create(req, res, next));

/**
 * @swagger
 * /help-queries:
 *   get:
 *     summary: List help queries (scoped by role)
 *     description: |
 *       Returns queries visible to the requesting user.
 *       - `SUPER_ADMIN` — all queries
 *       - All other roles — queries they raised + queries where they are a recipient
 *     tags: [Help Queries]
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
 *       - in: query
 *         name: isResolved
 *         schema:
 *           type: string
 *           enum: [true, false]
 *         description: Filter by resolved status
 *     responses:
 *       200:
 *         description: Queries fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/help-queries', authenticateJwt, (req, res, next) => helpQueryController.getAll(req, res, next));

/**
 * @swagger
 * /help-queries/{id}:
 *   get:
 *     summary: Get a help query by ID (auto marks as read)
 *     description: Fetches the query and automatically marks it as read for the requesting user.
 *     tags: [Help Queries]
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
 *         description: Query fetched and marked as read
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: Query not found
 */
router.get('/help-queries/:id', authenticateJwt, ...mongoIdParam, (req, res, next) => helpQueryController.getById(req, res, next));

/**
 * @swagger
 * /help-queries/{id}/read:
 *   patch:
 *     summary: Explicitly mark a query as read
 *     tags: [Help Queries]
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
 *         description: Marked as read
 *       403:
 *         description: Access denied
 *       404:
 *         description: Query not found
 */
router.patch('/help-queries/:id/read', authenticateJwt, ...mongoIdParam, (req, res, next) => helpQueryController.markRead(req, res, next));

/**
 * @swagger
 * /help-queries/{id}/resolve:
 *   patch:
 *     summary: Resolve a help query (SUPER_ADMIN only)
 *     tags: [Help Queries]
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
 *         description: Query resolved successfully
 *       403:
 *         description: SUPER_ADMIN only
 *       404:
 *         description: Query not found
 *       409:
 *         description: Query is already resolved
 */
router.patch('/help-queries/:id/resolve', authenticateJwt, ...mongoIdParam, (req, res, next) => helpQueryController.resolve(req, res, next));

module.exports = router;
