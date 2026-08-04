const express = require('express');
const router = express.Router();
const runSeed = require('../seeders/index');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS } = require('../utils/constants');

/**
 * @swagger
 * /seed:
 *   post:
 *     summary: Run database seeder
 *     description: |
 *       Seeds default permissions, roles, and Super Admin user.
 *       **Clears all existing permissions, roles, users, and audit logs before seeding.**
 *     tags: [Seed]
 *     security: []
 *     responses:
 *       200:
 *         description: Seeding completed successfully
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
 *                           example: "Seeding completed successfully"
 *       403:
 *         description: Not allowed in production
 *       500:
 *         description: Seeding failed
 */
router.post('/seed', async (req, res, next) => {
  try {
    const summary = await runSeed();
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: 'Seeding completed successfully', summary }));
  } catch (error) {
    next(error);
  }
});

module.exports = router;
