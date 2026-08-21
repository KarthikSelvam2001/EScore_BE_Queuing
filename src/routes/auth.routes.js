const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { authenticateJwt, extractToken } = require('../middleware/jwt.middleware');
const {
  registerValidator,
  loginValidator,
  refreshTokenValidator,
  forgotPasswordValidator,
  verifyOtpValidator,
  resetPasswordValidator,
  changePasswordValidator,
  logoutValidator,
} = require('../validators/auth.validator');

/**
 * @swagger
 * tags:
 *   - name: Auth
 *     description: Authentication — register, login, OTP, password management
 *   - name: Health
 *     description: Server health check
 */

/**
 * @swagger
 * components:
 *   securitySchemes:
 *     BearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *   schemas:
 *     MobileNumber:
 *       type: object
 *       required: [number, isPrimary]
 *       properties:
 *         number:
 *           type: string
 *           description: Exactly 10 numeric digits
 *           example: "9876543210"
 *         isPrimary:
 *           type: boolean
 *           example: true
 *     Address:
 *       type: object
 *       properties:
 *         address:
 *           type: string
 *           example: "12 Main Street"
 *         pincode:
 *           type: string
 *           example: "600001"
 *         city:
 *           type: string
 *           example: "Chennai"
 *         state:
 *           type: string
 *           example: "Tamil Nadu"
 *     ApiError:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         timestamp:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 *         error:
 *           type: string
 *           example: "Error message"
 *     ApiSuccess:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         timestamp:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 *         data:
 *           type: object
 *     UserSettings:
 *       type: object
 *       properties:
 *         isDark:
 *           type: boolean
 *           example: false
 *         fontFamily:
 *           type: string
 *           example: "Inter"
 *         fontSize:
 *           type: integer
 *           example: 14
 *         colorCode:
 *           type: string
 *           description: Hex color code (default #25D366)
 *           example: "#25D366"
 *         brightness:
 *           type: integer
 *           example: 100
 *         isDefault:
 *           type: boolean
 *           description: Set to false once user customizes settings
 *           example: true
 *     UserRef:
 *       type: object
 *       description: Slim user reference (used in createdBy / updatedBy / hierarchyCreatedBy)
 *       properties:
 *         _id:
 *           type: string
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         name:
 *           type: string
 *           example: "Ragul Admin"
 *         mobileNumbers:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/MobileNumber'
 *         role:
 *           type: object
 *           nullable: true
 *           properties:
 *             _id:
 *               type: string
 *             roleName:
 *               type: string
 *               example: "Admin"
 *             roleCode:
 *               type: string
 *               example: "ADMIN"
 *     UserSafe:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         name:
 *           type: string
 *           example: "Selvam Kumar"
 *         profilePhoto:
 *           type: string
 *           nullable: true
 *           example: null
 *         aadhaarNumber:
 *           type: string
 *           nullable: true
 *           example: "333344445555"
 *         mobileNumbers:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/MobileNumber'
 *           example: [{"number": "9876543210", "isPrimary": true}]
 *         addresses:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Address'
 *         role:
 *           type: object
 *           nullable: true
 *           properties:
 *             _id:
 *               type: string
 *             roleName:
 *               type: string
 *               example: "Shop Owner"
 *             roleCode:
 *               type: string
 *               example: "SHOP_OWNER"
 *             permissions:
 *               type: array
 *               description: |
 *                 Permission codes assigned to this role.
 *                 - SUPER_ADMIN: all 30 permissions
 *                 - ADMIN: shop CRUD, user CRUD, lend CRUD, customer CRUD, credit_score.read, dashboard.read, report.read, role.read, permission.read
 *                 - STAFF: shop.read, shop.update, user.read, user.update, lend.read, customer.read, dashboard.read, report.read
 *                 - SHOP_OWNER: shop.read, lend.create, lend.read, lend.update, customer.create, customer.read, customer.update, credit_score.read, dashboard.read
 *                 - USER: lend.read, credit_score.read
 *               items:
 *                 type: string
 *               example: ["lend.create", "lend.read", "lend.update", "customer.create", "customer.read", "customer.update", "credit_score.read", "dashboard.read", "shop.read"]
 *         createdBy:
 *           $ref: '#/components/schemas/UserRef'
 *         updatedBy:
 *           nullable: true
 *           allOf:
 *             - $ref: '#/components/schemas/UserRef'
 *         hierarchyCreatedBy:
 *           type: array
 *           description: |
 *             Full ancestor chain from direct parent up to the top-most creator.
 *             e.g. for a USER: [SHOP_OWNER, STAFF, ADMIN]
 *             Empty array if user has no creator (e.g. SUPER_ADMIN).
 *           items:
 *             $ref: '#/components/schemas/UserRef'
 *           example:
 *             - _id: "64f1a2b3c4d5e6f7a8b9c0d2"
 *               name: "Neshath"
 *               mobileNumbers: [{"number": "9111111111", "isPrimary": true}]
 *               role: {"_id": "...", "roleName": "Shop Owner", "roleCode": "SHOP_OWNER"}
 *             - _id: "64f1a2b3c4d5e6f7a8b9c0d3"
 *               name: "Mahan"
 *               mobileNumbers: [{"number": "9222222222", "isPrimary": true}]
 *               role: {"_id": "...", "roleName": "Staff", "roleCode": "STAFF"}
 *             - _id: "64f1a2b3c4d5e6f7a8b9c0d4"
 *               name: "Ragul"
 *               mobileNumbers: [{"number": "9333333333", "isPrimary": true}]
 *               role: {"_id": "...", "roleName": "Admin", "roleCode": "ADMIN"}
 *         shops:
 *           type: array
 *           description: Only present for SHOP_OWNER role — list of mapped shops
 *           nullable: true
 *           items:
 *             type: object
 *             properties:
 *               _id:
 *                 type: string
 *               name:
 *                 type: string
 *                 example: "ColorCraft Paints"
 *         settings:
 *           $ref: '#/components/schemas/UserSettings'
 *         isActive:
 *           type: boolean
 *           example: true
 *         isFirst:
 *           type: boolean
 *           description: true until user changes their password for the first time
 *           example: true
 *         createdAt:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 *         updatedAt:
 *           type: string
 *           example: "2025-01-01T00:00:00.000Z"
 *     Pagination:
 *       type: object
 *       properties:
 *         count:
 *           type: integer
 *           description: Number of records in this page
 *           example: 10
 *         total:
 *           type: integer
 *           description: Total matching records
 *           example: 42
 *         page:
 *           type: integer
 *           example: 1
 *         limit:
 *           type: integer
 *           example: 10
 *         totalPages:
 *           type: integer
 *           example: 5
 *         hasNextPage:
 *           type: boolean
 *           example: true
 *         hasPreviousPage:
 *           type: boolean
 *           example: false
 *     AuthResponse:
 *       type: object
 *       properties:
 *         accessToken:
 *           type: string
 *           description: JWT access token — expires in 1 hour
 *           example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *         refreshToken:
 *           type: string
 *           description: JWT refresh token — expires in 1 day
 *           example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *         user:
 *           $ref: '#/components/schemas/UserSafe'
 */

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user (self-registration)
 *     description: |
 *       Self-registration endpoint. `mobileNumbers` must contain exactly one entry with `isPrimary: true`.
 *       Password must be min 8 chars with at least one uppercase, one lowercase, and one digit.
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, mobileNumbers, password, confirmPassword]
 *             properties:
 *               name:
 *                 type: string
 *                 example: "John Doe"
 *               aadhaarNumber:
 *                 type: string
 *                 description: Optional — 12 numeric digits
 *                 example: "123456789012"
 *               mobileNumbers:
 *                 type: array
 *                 description: Must include exactly one entry with isPrimary true
 *                 items:
 *                   $ref: '#/components/schemas/MobileNumber'
 *                 example: [{"number": "9876543210", "isPrimary": true}]
 *               addresses:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Address'
 *               password:
 *                 type: string
 *                 description: Min 8 chars, must include uppercase, lowercase, digit
 *                 example: "Password@123"
 *               confirmPassword:
 *                 type: string
 *                 example: "Password@123"
 *               shopId:
 *                 type: string
 *                 nullable: true
 *                 example: null
 *               roleId:
 *                 type: string
 *                 nullable: true
 *                 example: null
 *     responses:
 *       201:
 *         description: User registered successfully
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
 *                           example: "User registered successfully"
 *                         user:
 *                           $ref: '#/components/schemas/UserSafe'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 *       409:
 *         description: Mobile number already registered
 */
router.post('/auth/register', ...registerValidator, authController.register.bind(authController));

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login with primary mobile number and password
 *     description: |
 *       Login using the primary mobile number registered on the account.
 *
 *       **Seeded credentials:**
 *       | Role | Mobile | Password |
 *       |------|--------|----------|
 *       | SUPER_ADMIN | 0000000000 | SuperAdmin@123 |
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [mobileNumber, password]
 *             properties:
 *               mobileNumber:
 *                 type: string
 *                 description: Primary mobile number — exactly 10 digits
 *                 example: "0000000000"
 *               password:
 *                 type: string
 *                 example: "SuperAdmin@123"
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Invalid mobile number or password
 */
router.post('/auth/login', ...loginValidator, authController.login.bind(authController));

/**
 * @swagger
 * /auth/refresh-token:
 *   post:
 *     summary: Rotate access and refresh tokens
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *     responses:
 *       200:
 *         description: New tokens and user returned
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: '#/components/schemas/AuthResponse'
 *       401:
 *         description: Invalid or expired refresh token
 */
router.post('/auth/refresh-token', ...refreshTokenValidator, authController.refreshToken.bind(authController));

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Send OTP to registered primary mobile number
 *     description: |
 *       Sends a 4-digit OTP to the user's primary mobile number.
 *       OTP expires in **5 minutes**.
 *       In development mode, OTP `1234` is always accepted as a static bypass.
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [mobileNumber]
 *             properties:
 *               mobileNumber:
 *                 type: string
 *                 description: Primary mobile number — exactly 10 digits
 *                 example: "9876543210"
 *     responses:
 *       200:
 *         description: OTP sent successfully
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
 *                           example: "OTP sent successfully"
 *       400:
 *         description: Validation error
 *       404:
 *         description: User not found
 */
router.post('/auth/forgot-password', ...forgotPasswordValidator, authController.forgotPassword.bind(authController));

/**
 * @swagger
 * /auth/verify-otp:
 *   post:
 *     summary: Verify 6-digit OTP from forgot-password flow
 *     description: |
 *       Verifies the 4-digit OTP sent via `POST /auth/forgot-password`.
 *       OTP expires in **5 minutes**.
 *       In development mode, OTP `1234` is always accepted as a static bypass.
 *       Must call `POST /auth/reset-password` after this step.
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [mobileNumber, otp]
 *             properties:
 *               mobileNumber:
 *                 type: string
 *                 description: Primary mobile number — exactly 10 digits
 *                 example: "9876543210"
 *               otp:
 *                 type: string
 *                 description: "4-digit numeric OTP (dev bypass: 1234)"
 *                 example: "1234"
 *     responses:
 *       200:
 *         description: OTP verified successfully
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
 *                           example: "OTP verified successfully"
 *       400:
 *         description: Invalid or expired OTP
 *       404:
 *         description: User not found
 */
router.post('/auth/verify-otp', ...verifyOtpValidator, authController.verifyOtp.bind(authController));

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     summary: Reset password after OTP verification
 *     description: |
 *       Must call `POST /auth/verify-otp` successfully before this step.
 *       New password must be different from the current password.
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [mobileNumber, newPassword, confirmPassword]
 *             properties:
 *               mobileNumber:
 *                 type: string
 *                 description: Primary mobile number — exactly 10 digits
 *                 example: "9876543210"
 *               newPassword:
 *                 type: string
 *                 description: Min 8 chars, must include uppercase, lowercase, digit
 *                 example: "ShopOwner@456"
 *               confirmPassword:
 *                 type: string
 *                 example: "ShopOwner@456"
 *     responses:
 *       200:
 *         description: Password reset successfully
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
 *                           example: "Password reset successfully"
 *       400:
 *         description: Validation error or same as old password
 *       404:
 *         description: User not found
 */
router.post('/auth/reset-password', ...resetPasswordValidator, authController.resetPassword.bind(authController));

/**
 * @swagger
 * /auth/change-password:
 *   post:
 *     summary: Change password while logged in
 *     description: Requires Bearer token. `mobileNumber` must match the logged-in user's primary mobile.
 *     tags: [Auth]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [mobileNumber, oldPassword, newPassword, confirmPassword]
 *             properties:
 *               mobileNumber:
 *                 type: string
 *                 description: Must be the logged-in user's primary mobile number — exactly 10 digits
 *                 example: "0000000000"
 *               oldPassword:
 *                 type: string
 *                 example: "SuperAdmin@123"
 *               newPassword:
 *                 type: string
 *                 description: Min 8 chars, must include uppercase, lowercase, digit
 *                 example: "SuperAdmin@456"
 *               confirmPassword:
 *                 type: string
 *                 example: "SuperAdmin@456"
 *     responses:
 *       200:
 *         description: Password changed successfully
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
 *                           example: "Password changed successfully"
 *       400:
 *         description: Old password incorrect or same as new password
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 */
router.post('/auth/change-password', authenticateJwt, ...changePasswordValidator, authController.changePassword.bind(authController));

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout and invalidate refresh token
 *     tags: [Auth]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *     responses:
 *       200:
 *         description: Logged out successfully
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
 *                           example: "Logged out successfully"
 *                         accessToken:
 *                           type: string
 *                           nullable: true
 *                           example: null
 *                         refreshToken:
 *                           type: string
 *                           nullable: true
 *                           example: null
 *       401:
 *         description: Unauthorized
 */
router.post('/auth/logout', authenticateJwt, ...logoutValidator, authController.logout.bind(authController));

/**
 * @swagger
 * /auth/validate-token:
 *   get:
 *     summary: Validate access token and return current user
 *     tags: [Auth]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Token valid — returns user object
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
 *                         valid:
 *                           type: boolean
 *                           example: true
 *                         user:
 *                           $ref: '#/components/schemas/UserSafe'
 *       401:
 *         description: Invalid or expired token
 */
router.get('/auth/validate-token', extractToken, authController.validateToken.bind(authController));

module.exports = router;
