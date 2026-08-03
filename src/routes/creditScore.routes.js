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
 *       Sends a static OTP (1234) to the given mobile number.
 *       If the customer does not exist, a new customer record is created automatically.
 *       **Bearer token required.**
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
 *                 example: "+916382542631"
 *     responses:
 *       200:
 *         description: OTP sent successfully
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2026-07-30T10:00:00.000Z"
 *               data:
 *                 message: "OTP sent successfully"
 *                 mobileNumber: "+916382542631"
 *       400:
 *         description: Invalid mobile number format
 *       401:
 *         description: Unauthorized — Bearer token required
 */
router.post('/credit-score/request-otp', authenticateJwt, authorize('credit_score.read'), requestOtpValidator, controller.requestOtp);

/**
 * @swagger
 * /credit-score/verify-otp:
 *   post:
 *     summary: Verify OTP and get credit score
 *     description: |
 *       Verifies the OTP (static: 1234) and returns the customer's credit score
 *       calculated from their lend history.
 *       **Bearer token required.**
 *
 *       **Score Formula:** `max(0, 100 - overdue_lends × 10)`
 *
 *       **Score Labels:**
 *       | Range    | Label     |
 *       |----------|-----------|
 *       | 81–100   | Excellent |
 *       | 61–80    | Good      |
 *       | 41–60    | Fair      |
 *       | 21–40    | Poor      |
 *       | 0–20     | Very Poor |
 *
 *       **Lend Breakdown Ranges:**
 *       - Less than ₹10,000
 *       - ₹10,000 – ₹50,000
 *       - Greater than ₹50,000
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
 *                 example: "+916382542631"
 *               otp:
 *                 type: string
 *                 example: "1234"
 *     responses:
 *       200:
 *         description: Credit score returned successfully
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               timestamp: "2026-07-30T10:00:00.000Z"
 *               data:
 *                 message: "OTP verified successfully"
 *                 mobileNumber: "+916382542631"
 *                 creditScore: 80
 *                 scoreLabel: "Good"
 *                 totalLend: 3
 *                 completed: 1
 *                 overdue: 2
 *                 lendBreakdown:
 *                   - label: "Less than ₹10,000"
 *                     count: 1
 *                   - label: "₹10,000 – ₹50,000"
 *                     count: 2
 *                   - label: "Greater than ₹50,000"
 *                     count: 0
 *       400:
 *         description: Invalid OTP
 *         content:
 *           application/json:
 *             example:
 *               success: false
 *               timestamp: "2026-07-30T10:00:00.000Z"
 *               error: "Invalid or expired OTP"
 *       401:
 *         description: Unauthorized — Bearer token required
 *       404:
 *         description: Customer not found — request OTP first
 *         content:
 *           application/json:
 *             example:
 *               success: false
 *               timestamp: "2026-07-30T10:00:00.000Z"
 *               error: "Customer not found"
 */
router.post('/credit-score/verify-otp', authenticateJwt, authorize('credit_score.read'), verifyOtpValidator, controller.verifyOtp);

module.exports = router;
