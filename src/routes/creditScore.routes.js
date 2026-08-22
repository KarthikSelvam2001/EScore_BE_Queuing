const express = require('express');
const router = express.Router();
const controller = require('../controllers/creditScore.controller');
const { authenticateJwt } = require('../middleware/jwt.middleware');
const { authorize } = require('../middleware/authorize.middleware');
const { requestOtpValidator, verifyOtpValidator } = require('../validators/creditScore.validator');

/**
 * @swagger
 * tags:
 *   name: Credit Score
 *   description: Credit score check via OTP — Bearer token required
 */

/**
 * @swagger
 * /credit-score/request-otp:
 *   post:
 *     summary: Request OTP for credit score check
 *     description: |
 *       Sends a static OTP (`1234`) to the given mobile number.
 *       If the customer does not exist, a minimal customer record is created automatically.
 *       OTP does not expire for credit score flow — it is always `1234`.
 *       **Bearer token required.** Requires `credit_score.read` permission.
 *     tags: [Credit Score]
 *     security:
 *       - BearerAuth: []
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
 *                 description: Customer's primary mobile number (E.164 format)
 *                 example: "+919876543210"
 *     responses:
 *       200:
 *         description: OTP sent successfully
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 message: "OTP sent successfully"
 *                 mobileNumber: "+919876543210"
 *       400:
 *         description: Invalid mobile number format
 *       401:
 *         description: Unauthorized — Bearer token required
 *       403:
 *         description: Missing permission credit_score.read
 */
router.post('/credit-score/request-otp', authenticateJwt, authorize('credit_score.read'), requestOtpValidator, controller.requestOtp);

/**
 * @swagger
 * /credit-score/verify-otp:
 *   post:
 *     summary: Verify OTP and get credit score
 *     description: |
 *       Verifies the OTP (always `1234`) and returns the customer's credit score
 *       calculated from their lend history.
 *       **Bearer token required.** Requires `credit_score.read` permission.
 *
 *       **Score Formula:** `max(0, min(100, 50 + completed × 5 - overdue × 10))`
 *       Base score is 50. No lends = 50.
 *
 *       **Score Labels:**
 *       | Range  | Label     |
 *       |--------|-----------|
 *       | 81–100 | Excellent |
 *       | 61–80  | Good      |
 *       | 41–60  | Fair      |
 *       | 21–40  | Poor      |
 *       | 0–20   | Very Poor |
 *
 *       **Lend Breakdown Ranges:**
 *       | Label                | Range             |
 *       |----------------------|-------------------|
 *       | Greater than ₹20,000 | ₹20,001+          |
 *       | Greater than ₹10,000 | ₹10,001 – ₹20,000 |
 *       | Lesser than ₹50,000  | ₹0 – ₹10,000      |
 *     tags: [Credit Score]
 *     security:
 *       - BearerAuth: []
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
 *                 description: Customer's primary mobile number
 *                 example: "+919876543210"
 *               otp:
 *                 type: string
 *                 description: 4-digit OTP (always 1234 for credit score flow)
 *                 example: "1234"
 *     responses:
 *       200:
 *         description: Credit score returned successfully
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               data:
 *                 message: "OTP verified successfully"
 *                 customer:
 *                   name: "Ravi Kumar"
 *                   mobileNumbers: [{"number": "+919876543210", "isPrimary": true}]
 *                   aadhaarNumber: "123456789012"
 *                 creditScore: 45
 *                 scoreLabel: "Fair"
 *                 totalLend: 4
 *                 completed: 1
 *                 pending: 1
 *                 overdue: 2
 *                 lendBreakdown:
 *                   - label: "Greater than ₹20,000"
 *                     count: 1
 *                   - label: "Greater than ₹10,000"
 *                     count: 1
 *                   - label: "Lesser than ₹50,000"
 *                     count: 1
 *       400:
 *         description: Invalid OTP
 *         content:
 *           application/json:
 *             example:
 *               success: false
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               error: "Invalid or expired OTP"
 *       401:
 *         description: Unauthorized — Bearer token required
 *       403:
 *         description: Missing permission credit_score.read
 *       404:
 *         description: Customer not found — call request-otp first
 *         content:
 *           application/json:
 *             example:
 *               success: false
 *               timestamp: "2025-01-01T00:00:00.000Z"
 *               error: "Customer not found"
 */
router.post('/credit-score/verify-otp', authenticateJwt, authorize('credit_score.read'), verifyOtpValidator, controller.verifyOtp);

module.exports = router;
