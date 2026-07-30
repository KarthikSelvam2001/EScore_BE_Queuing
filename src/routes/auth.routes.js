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
 *   name: Auth
 *   description: Authentication endpoints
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
 *     RegisterRequest:
 *       type: object
 *       required: [name, username, mobileNumber, email, password, confirmPassword]
 *       properties:
 *         name:
 *           type: string
 *           example: John Doe
 *         username:
 *           type: string
 *           example: johndoe
 *         mobileNumber:
 *           type: string
 *           example: "+919876543210"
 *         email:
 *           type: string
 *           example: john@example.com
 *         password:
 *           type: string
 *           example: Password@123
 *         confirmPassword:
 *           type: string
 *           example: Password@123
 *         organizationId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         roleId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d2
 *     LoginRequest:
 *       type: object
 *       required: [usernameOrMobile, password]
 *       properties:
 *         usernameOrMobile:
 *           type: string
 *           example: johndoe
 *         password:
 *           type: string
 *           example: Password@123
 *     RefreshTokenRequest:
 *       type: object
 *       required: [refreshToken]
 *       properties:
 *         refreshToken:
 *           type: string
 *           example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *     ForgotPasswordRequest:
 *       type: object
 *       required: [mobileNumber]
 *       properties:
 *         mobileNumber:
 *           type: string
 *           example: "+919876543210"
 *     VerifyOtpRequest:
 *       type: object
 *       required: [mobileNumber, otp]
 *       properties:
 *         mobileNumber:
 *           type: string
 *           example: "+919876543210"
 *         otp:
 *           type: string
 *           example: "123456"
 *     ResetPasswordRequest:
 *       type: object
 *       required: [mobileNumber, newPassword, confirmPassword]
 *       properties:
 *         mobileNumber:
 *           type: string
 *           example: "+919876543210"
 *         newPassword:
 *           type: string
 *           example: NewPassword@456
 *         confirmPassword:
 *           type: string
 *           example: NewPassword@456
 *     ChangePasswordRequest:
 *       type: object
 *       required: [mobileNumber, oldPassword, newPassword, confirmPassword]
 *       properties:
 *         mobileNumber:
 *           type: string
 *           example: "+919876543210"
 *         oldPassword:
 *           type: string
 *           example: Password@123
 *         newPassword:
 *           type: string
 *           example: NewPassword@456
 *         confirmPassword:
 *           type: string
 *           example: NewPassword@456
 *     LogoutRequest:
 *       type: object
 *       properties:
 *         refreshToken:
 *           type: string
 *           example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 */

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *     responses:
 *       201:
 *         description: User registered successfully
 *       400:
 *         description: Validation error
 *       409:
 *         description: Duplicate username, mobile, or email
 */
router.post('/auth/register', ...registerValidator, authController.register.bind(authController));

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login with username or mobile number
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Login successful — returns accessToken, refreshToken, user
 *       400:
 *         description: Validation error
 *       401:
 *         description: Invalid credentials
 */
router.post('/auth/login', ...loginValidator, authController.login.bind(authController));

/**
 * @swagger
 * /auth/refresh-token:
 *   post:
 *     summary: Get new access token using refresh token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RefreshTokenRequest'
 *     responses:
 *       200:
 *         description: New access token, refresh token and user returned
 *       401:
 *         description: Invalid or expired refresh token
 */
router.post(
  '/auth/refresh-token',
  ...refreshTokenValidator,
  authController.refreshToken.bind(authController)
);

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Send OTP to registered mobile number
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ForgotPasswordRequest'
 *     responses:
 *       200:
 *         description: OTP sent successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: User not found
 */
router.post(
  '/auth/forgot-password',
  ...forgotPasswordValidator,
  authController.forgotPassword.bind(authController)
);

/**
 * @swagger
 * /auth/verify-otp:
 *   post:
 *     summary: Verify OTP for password reset
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/VerifyOtpRequest'
 *     responses:
 *       200:
 *         description: OTP verified successfully
 *       400:
 *         description: Invalid or expired OTP
 *       404:
 *         description: User not found
 */
router.post(
  '/auth/verify-otp',
  ...verifyOtpValidator,
  authController.verifyOtp.bind(authController)
);

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     summary: Reset password after OTP verification (no old password required)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ResetPasswordRequest'
 *     responses:
 *       200:
 *         description: Password reset successfully
 *       400:
 *         description: Validation error (returns plain string message) or same password
 *       404:
 *         description: User not found
 */
router.post(
  '/auth/reset-password',
  ...resetPasswordValidator,
  authController.resetPassword.bind(authController)
);

/**
 * @swagger
 * /auth/change-password:
 *   post:
 *     summary: Change password for logged in user
 *     tags: [Auth]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ChangePasswordRequest'
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Old password incorrect or same password
 *       404:
 *         description: User not found
 */
router.post(
  '/auth/change-password',
  authenticateJwt,
  ...changePasswordValidator,
  authController.changePassword.bind(authController)
);

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout user and invalidate refresh token
 *     tags: [Auth]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LogoutRequest'
 *     responses:
 *       200:
 *         description: Logged out successfully
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/auth/logout',
  authenticateJwt,
  ...logoutValidator,
  authController.logout.bind(authController)
);

/**
 * @swagger
 * /auth/validate-token:
 *   get:
 *     summary: Validate access token
 *     tags: [Auth]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Token is valid — returns user info
 *       401:
 *         description: Invalid or expired token
 */
router.get('/auth/validate-token', extractToken, authController.validateToken.bind(authController));

module.exports = router;
