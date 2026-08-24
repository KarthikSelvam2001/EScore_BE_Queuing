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
  handle,
];

/**
 * @swagger
 * tags:
 *   name: Help Queries
 *   description: |
 *     Help query system — any authenticated user raises a query with just a message.
 *     Recipients are **fully auto-assigned** based on the requester's role hierarchy.
 *     SUPER_ADMIN always receives every query automatically via `superAdminRead`.
 *
 *     **Auto recipient rules:**
 *     | Role         | Recipients auto-assigned                              |
 *     |--------------|-------------------------------------------------------|
 *     | `USER`       | SHOP_OWNER → STAFF → ADMIN up chain + SUPER_ADMIN     |
 *     | `SHOP_OWNER` | STAFF → ADMIN up chain + SUPER_ADMIN                  |
 *     | `STAFF`      | ADMIN creator + SUPER_ADMIN                           |
 *     | `ADMIN`      | SUPER_ADMIN only                                      |
 *
 *     **Visibility:**
 *     | Role         | Visible queries                                      |
 *     |--------------|------------------------------------------------------|
 *     | `SUPER_ADMIN`| All queries in the system                            |
 *     | Others       | Queries they raised + queries sent to them           |
 *
 *     **Read tracking:** Each recipient has an individual `readAt` timestamp.
 *     SUPER_ADMIN has a separate `superAdminRead` field.
 */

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
 *       Send only `message`. Recipients are fully auto-assigned based on your role hierarchy.
 *       No `recipientRoles` or any selection needed from any role.
 *
 *       | Role         | Who receives it                                       |
 *       |--------------|-------------------------------------------------------|
 *       | `USER`       | SHOP_OWNER → STAFF → ADMIN up chain + SUPER_ADMIN     |
 *       | `SHOP_OWNER` | STAFF → ADMIN up chain + SUPER_ADMIN                  |
 *       | `STAFF`      | ADMIN creator + SUPER_ADMIN                           |
 *       | `ADMIN`      | SUPER_ADMIN only                                      |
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
 *     responses:
 *       201:
 *         description: Help query raised successfully
 *       400:
 *         description: Message is required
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
