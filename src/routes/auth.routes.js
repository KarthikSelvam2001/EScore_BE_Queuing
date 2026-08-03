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
 *           example: "+919876543210"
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
 *           example: "#25D366"
 *         brightness:
 *           type: integer
 *           example: 100
 *         isDefault:
 *           type: boolean
 *           example: true
 *     UserSafe:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *         name:
 *           type: string
 *           example: "Selvam"
 *         profilePhoto:
 *           type: string
 *           nullable: true
 *           example: null
 *         aadhaarNumber:
 *           type: string
 *           nullable: true
 *           example: "123456789012"
 *         mobileNumbers:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/MobileNumber'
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
 *               description: Permission codes assigned to this role
 *               items:
 *                 type: string
 *               example: ["shop.read", "lend.create", "lend.read", "lend.update", "customer.create", "customer.read", "customer.update", "credit_score.read", "dashboard.read", "report.read"]
 *         shop:
 *           type: object
 *           nullable: true
 *           properties:
 *             _id:
 *               type: string
 *             name:
 *               type: string
 *               example: "ColorCraft Paints"
 *         settings:
 *           $ref: '#/components/schemas/UserSettings'
 *         isActive:
 *           type: boolean
 *           example: true
 *     AuthResponse:
 *       type: object
 *       properties:
 *         accessToken:
 *           type: string
 *           example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *         refreshToken:
 *           type: string
 *           example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *         user:
 *           $ref: '#/components/schemas/UserSafe'
 */

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user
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
 *                 example: "123456789012"
 *               mobileNumbers:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/MobileNumber'
 *               addresses:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Address'
 *               password:
 *                 type: string
 *                 example: "Password@123"
 *               confirmPassword:
 *                 type: string
 *                 example: "Password@123"
 *               shopId:
 *                 type: string
 *                 example: "64f1a2b3c4d5e6f7a8b9c0d1"
 *               roleId:
 *                 type: string
 *                 example: "64f1a2b3c4d5e6f7a8b9c0d2"
 *     responses:
 *       201:
 *         description: User registered successfully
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
 *                 description: Primary mobile number (E.164 format)
 *                 example: "+11000000030"
 *               password:
 *                 type: string
 *                 example: "ShopOwner@123"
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
 *     description: In development mode, OTP `123456` is accepted as a static bypass.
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
 *                 example: "+919876543210"
 *     responses:
 *       200:
 *         description: OTP sent successfully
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
 *     summary: Verify OTP (expires in 5 minutes)
 *     description: In development mode, OTP `123456` is accepted as a static bypass.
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
 *                 example: "+919876543210"
 *               otp:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: OTP verified successfully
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
 *                 example: "+919876543210"
 *               newPassword:
 *                 type: string
 *                 example: "NewPassword@456"
 *               confirmPassword:
 *                 type: string
 *                 example: "NewPassword@456"
 *     responses:
 *       200:
 *         description: Password reset successfully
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
 *                 example: "+919876543210"
 *               oldPassword:
 *                 type: string
 *                 example: "Password@123"
 *               newPassword:
 *                 type: string
 *                 example: "NewPassword@456"
 *               confirmPassword:
 *                 type: string
 *                 example: "NewPassword@456"
 *     responses:
 *       200:
 *         description: Password changed successfully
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
