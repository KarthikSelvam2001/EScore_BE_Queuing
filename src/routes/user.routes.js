const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const {
  createUserValidator,
  updateUserValidator,
  updateStatusValidator,
  updateSettingsValidator,
  mongoIdParamValidator,
} = require('../validators/user.validator');
const { uploadProfilePhoto } = require('../middleware/upload.middleware');

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: |
 *     User management — requires `user.*` permissions. All endpoints accept `multipart/form-data`.
 *
 *     **Role hierarchy — who can create which roles:**
 *     | Creator       | Can create roles               |
 *     |---------------|--------------------------------|
 *     | `SUPER_ADMIN` | ADMIN, STAFF, SHOP_OWNER, USER |
 *     | `ADMIN`       | STAFF, SHOP_OWNER              |
 *     | `STAFF`       | SHOP_OWNER                     |
 *
 *     **Scope rules (GET /users):**
 *     - `SUPER_ADMIN` sees all users
 *     - `ADMIN` sees users in own shops + shops of STAFFs they created
 *     - `STAFF` sees users in own shops + shops of SHOP_OWNERs they created
 *     - `SHOP_OWNER` and `USER` have no user management access
 *     - Supports `?isActive=true|false|all` (default: `true`), `?isDeleted=false|true|all` (default: `false`), `?roleCode=`, `?createdBy=`
 */

/**
 * @swagger
 * /users:
 *   post:
 *     summary: Create a new user
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [name, mobileNumbers]
 *             properties:
 *               name:
 *                 type: string
 *                 example: "Arjun Venkatesh"
 *               aadhaarNumber:
 *                 type: string
 *                 example: "123456789012"
 *               profilePhoto:
 *                 type: string
 *                 format: binary
 *                 description: Image file (PNG/JPG/WEBP/GIF/BMP/SVG, max 50 KB)
 *               mobileNumbers:
 *                 type: string
 *                 description: JSON stringified array e.g. [{"number":"9876543210","isPrimary":true}]
 *                 example: '[{"number":"9876543210","isPrimary":true}]'
 *               addresses:
 *                 type: string
 *                 description: JSON stringified array
 *                 example: '[{"address":"12 Main St","city":"Chennai","pincode":"600001","state":"TN"}]'
 *               password:
 *                 type: string
 *                 example: "Admin@123"
 *               roleCode:
 *                 type: string
 *                 enum: [ADMIN, STAFF, SHOP_OWNER, USER]
 *                 example: "STAFF"
 *     responses:
 *       201:
 *         description: User created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission or role creation not allowed
 *       409:
 *         description: Mobile number already registered
 */
router.post('/users', authenticateJwt, authorize('user.create'), uploadProfilePhoto, ...createUserValidator, (req, res, next) => userController.create(req, res, next));

/**
 * @swagger
 * /users:
 *   get:
 *     summary: List users (scoped by role)
 *     description: |
 *       Returns users scoped by the caller's role. Deleted users excluded by default.
 *       - `SUPER_ADMIN` — all users
 *       - `ADMIN` — users in own shops + shops of STAFFs they created
 *       - `STAFF` — users in own shops + shops of SHOP_OWNERs they created
 *
 *       **Field masking (STAFF only):** When the target user's role is `USER`, `mobileNumbers.number` and `aadhaarNumber` are masked as `xxxxxxLAST4` (e.g. `xxxxxx3210`).
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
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
 *         description: Search by name, mobile number, or aadhaar number
 *         example: "Ravi"
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: string
 *           enum: [true, false, all]
 *           default: "true"
 *         description: Filter by active status
 *       - in: query
 *         name: isDeleted
 *         schema:
 *           type: string
 *           enum: [false, true, all]
 *           default: "false"
 *         description: Filter by deleted status
 *       - in: query
 *         name: roleCode
 *         schema:
 *           type: string
 *           enum: [SUPER_ADMIN, ADMIN, STAFF, SHOP_OWNER, USER]
 *         description: Filter by role code
 *       - in: query
 *         name: createdBy
 *         schema:
 *           type: string
 *         description: Filter by creator user ID
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [newest, oldest]
 *           default: newest
 *         description: Sort by date — newest first or oldest first
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: Date range start (YYYY-MM-DD)
 *         example: "2026-01-01"
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: Date range end (YYYY-MM-DD)
 *         example: "2026-12-31"
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *         description: Filter by address state (partial match)
 *         example: "Tamil Nadu"
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *         description: Filter by address city (partial match)
 *         example: "Chennai"
 *     responses:
 *       200:
 *         description: Paginated list of users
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
 *                           example: "Users fetched successfully"
 *                         users:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/UserSafe'
 *                         pagination:
 *                           $ref: '#/components/schemas/Pagination'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission user.read
 */
router.get('/users', authenticateJwt, authorize('user.read'), (req, res, next) => userController.getAll(req, res, next));

/**
 * @swagger
 * /users/filter-creators:
 *   get:
 *     summary: Get creators list for filter dropdown (hierarchy-scoped)
 *     description: |
 *       Returns the list of users who have created other users, scoped to the requesting user's hierarchy.
 *       Used to populate the **Created By** dropdown in the filter panel.
 *
 *       Supports `?search=` and pagination.
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by name or mobile number
 *         example: "Charan"
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Creators list fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 creators:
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
 *                       mobileNumbers:
 *                         type: array
 *                 pagination:
 *                   $ref: '#/components/schemas/Pagination'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission user.read
 */
router.get('/users/filter-creators', authenticateJwt, authorize('user.read'), (req, res, next) => userController.getFilterCreators(req, res, next));

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get user by ID
 *     description: |
 *       ADMIN/STAFF can only fetch users within their own shop.
 *
 *       **Field masking (STAFF only):** When the target user's role is `USER`, `mobileNumbers.number` and `aadhaarNumber` are masked as `xxxxxxLAST4` (e.g. `xxxxxx3210`).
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
 *         description: User found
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
 *                         user:
 *                           $ref: '#/components/schemas/UserSafe'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission or out-of-scope user
 *       404:
 *         description: User not found
 */
router.get('/users/:id', authenticateJwt, authorize('user.read'), ...mongoIdParamValidator, (req, res, next) => userController.getById(req, res, next));

/**
 * @swagger
 * /users/{id}:
 *   put:
 *     summary: Update a user
 *     description: |
 *       ADMIN/STAFF can only update users within their own shop. `roleId` cannot be changed.
 *       Send as `multipart/form-data`. Array fields (mobileNumbers, addresses) must be JSON stringified.
 *
 *       **Role restriction:** If the target user's role is `USER`, only `SUPER_ADMIN` and `ADMIN` can update their details.
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               aadhaarNumber:
 *                 type: string
 *               profilePhoto:
 *                 type: string
 *                 format: binary
 *                 description: Image file (PNG/JPG/WEBP/GIF/BMP/SVG, max 50 KB)
 *               mobileNumbers:
 *                 type: string
 *                 description: JSON stringified array
 *               addresses:
 *                 type: string
 *                 description: JSON stringified array
 *     responses:
 *       200:
 *         description: User updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission or out-of-scope user
 *       404:
 *         description: User not found
 *       409:
 *         description: Mobile number already registered
 */
router.put('/users/:id', authenticateJwt, authorize('user.update'), uploadProfilePhoto, ...updateUserValidator, (req, res, next) => userController.update(req, res, next));

/**
 * @swagger
 * /users/{id}:
 *   delete:
 *     summary: Soft delete a user (sets isDeleted=true, isActive=false)
 *     description: Deleted users are excluded from all GET responses by default. ADMIN/STAFF can only delete users within their own shop.
 *     tags: [Users]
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
 *         description: User deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission or out-of-scope user
 *       404:
 *         description: User not found
 */
router.delete('/users/:id', authenticateJwt, authorize('user.delete'), ...mongoIdParamValidator, (req, res, next) => userController.remove(req, res, next));

/**
 * @swagger
 * /users/settings:
 *   patch:
 *     summary: Update logged-in user's UI settings
 *     description: Only send fields you want to change. `isDefault` is auto-set to `false` on first customization.
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isDark:
 *                 type: boolean
 *                 example: true
 *               fontFamily:
 *                 type: string
 *                 example: "Roboto"
 *               fontSize:
 *                 type: integer
 *                 minimum: 8
 *                 maximum: 32
 *                 example: 16
 *               colorCode:
 *                 type: string
 *                 example: "#FF5722"
 *               brightness:
 *                 type: integer
 *                 minimum: 0
 *                 maximum: 100
 *                 example: 80
 *     responses:
 *       200:
 *         description: Settings updated successfully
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
 *                         user:
 *                           $ref: '#/components/schemas/UserSafe'
 *       400:
 *         description: Validation error or no settings provided
 *       401:
 *         description: Unauthorized
 */
router.patch('/users/settings', authenticateJwt, ...updateSettingsValidator, (req, res, next) => userController.updateSettings(req, res, next));

/**
 * @swagger
 * /users/{id}/status:
 *   patch:
 *     summary: Activate or deactivate a user
 *     description: |
 *       Only `SUPER_ADMIN` and `ADMIN` can change status. ADMIN is further restricted to users within their own shop.
 *
 *       **Role restriction:** If the target user's role is `USER`, only `SUPER_ADMIN` and `ADMIN` can change their status.
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [isActive]
 *             properties:
 *               isActive:
 *                 type: boolean
 *                 example: false
 *     responses:
 *       200:
 *         description: User activated or deactivated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing permission or out-of-scope user
 *       404:
 *         description: User not found
 */
router.patch('/users/:id/status', authenticateJwt, authorize('user.update'), ...updateStatusValidator, (req, res, next) => userController.updateStatus(req, res, next));

module.exports = router;
