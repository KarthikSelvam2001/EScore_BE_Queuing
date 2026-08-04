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
 *       **Clears permissions, roles, and audit_logs. Users are preserved.**
 *       Super Admin is created only if it does not already exist.
 *       Safe to call multiple times.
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
 *                         summary:
 *                           type: object
 *                           properties:
 *                             cleared:
 *                               type: array
 *                               items:
 *                                 type: string
 *                               example: ["permissions", "roles", "audit_logs"]
 *                             permissions:
 *                               type: integer
 *                               example: 21
 *                             roles:
 *                               type: array
 *                               items:
 *                                 type: object
 *                                 properties:
 *                                   roleCode:
 *                                     type: string
 *                                     example: "SUPER_ADMIN"
 *                                   permissionsAssigned:
 *                                     type: array
 *                                     items:
 *                                       type: string
 *                                     example: ["shop.create", "shop.read"]
 *                             superAdmin:
 *                               type: object
 *                               properties:
 *                                 mobile:
 *                                   type: string
 *                                   example: "0000000000"
 *                                 password:
 *                                   type: string
 *                                   example: "SuperAdmin@123"
 *                                 created:
 *                                   type: boolean
 *                                   example: true
 *                                 note:
 *                                   type: string
 *                                   example: "already exists, roleId updated"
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
