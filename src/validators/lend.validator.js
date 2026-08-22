const { body, param } = require('express-validator');
const { validationResult } = require('express-validator');
const { HTTP_STATUS } = require('../utils/constants');
const ApiResponse = require('../models/response.model');

const handle = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res.status(HTTP_STATUS.BAD_REQUEST).json(ApiResponse.error(errors.array()[0].msg));
  next();
};

const parseArrayFields = (...fields) => (req, res, next) => {
  fields.forEach((field) => {
    if (req.body[field] && typeof req.body[field] === 'string') {
      try { req.body[field] = JSON.parse(req.body[field]); } catch { /* leave as-is */ }
    }
  });
  next();
};

const parseBooleanFields = (...fields) => (req, res, next) => {
  fields.forEach((field) => {
    if (req.body[field] === 'true') req.body[field] = true;
    else if (req.body[field] === 'false') req.body[field] = false;
  });
  next();
};

const parseLendData = (req, res, next) => {
  if (req.body.lendData && typeof req.body.lendData === 'string') {
    try { req.body.lendData = JSON.parse(req.body.lendData); } catch { /* leave as-is */ }
  }
  next();
};

const addressValidator = (field) => [
  body(`${field}.*.address`).optional({ nullable: true }).trim(),
  body(`${field}.*.pincode`)
    .optional({ nullable: true })
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Pincode must be 6 digits'),
  body(`${field}.*.city`).optional({ nullable: true }).trim(),
  body(`${field}.*.state`).optional({ nullable: true }).trim(),
];

const createLendValidator = [
  parseArrayFields('mobileNumbers', 'addresses'),
  parseBooleanFields('hasGst', 'confirmed'),
  // Customer personal details
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('aadhaarNumber')
    .trim()
    .notEmpty()
    .withMessage('Aadhaar number is required')
    .isLength({ min: 12, max: 12 })
    .withMessage('Aadhaar must be 12 digits')
    .isNumeric()
    .withMessage('Aadhaar must contain only numbers'),
  body('mobileNumbers')
    .isArray({ min: 1 })
    .withMessage('At least one mobile number is required'),
  body('mobileNumbers.*.number')
    .trim()
    .notEmpty()
    .withMessage('Mobile number is required')
    .matches(/^\d{10}$/)
    .withMessage('Mobile number must be exactly 10 digits'),
  body('mobileNumbers.*.isPrimary')
    .isBoolean({ strict: false })
    .withMessage('isPrimary must be a boolean'),
  body('addresses')
    .isArray({ min: 1 })
    .withMessage('At least one address is required'),
  ...addressValidator('addresses'),

  // Lend details
  body('lendAmount')
    .notEmpty()
    .withMessage('Lend amount is required')
    .isNumeric()
    .withMessage('Lend amount must be a number')
    .custom((v) => v > 0)
    .withMessage('Lend amount must be greater than 0'),
  body('endDate')
    .notEmpty()
    .withMessage('End date is required')
    .isISO8601()
    .withMessage('Invalid date format')
    .custom((v) => new Date(v) > new Date())
    .withMessage('End date must be in the future'),
  body('remarks').optional({ nullable: true }).trim(),
  body('hasGst').optional().isBoolean().withMessage('hasGst must be a boolean'),
  body('gstInvoiceNumber')
    .optional({ nullable: true })
    .trim()
    .custom((val, { req }) => {
      if (req.body.hasGst === true && !val)
        throw new Error('GST invoice number is required when hasGst is true');
      return true;
    }),
  body('gstBillFile')
    .optional({ nullable: true })
    .trim()
    .custom((val, { req }) => {
      if (req.body.hasGst === true && !val && !req.file)
        throw new Error('GST bill file is required when hasGst is true');
      return true;
    }),
  body('confirmed')
    .notEmpty()
    .withMessage('Confirmation is required')
    .isBoolean()
    .withMessage('Confirmed must be a boolean')
    .custom((v) => v === true || v === 'true')
    .withMessage('You must confirm the lend terms'),
  handle,
];

const mongoIdParamValidator = [param('id').isMongoId().withMessage('Invalid ID'), handle];

const mobileParamValidator = [
  param('mobile')
    .trim().notEmpty().withMessage('Mobile number is required')
    .matches(/^\d{10}$/).withMessage('Mobile number must be exactly 10 digits'),
  handle,
];

const lendOtpRequestValidator = [
  parseLendData,
  parseArrayFields('addresses'),
  parseBooleanFields('hasGst'),
  body('primaryMobile')
    .trim().notEmpty().withMessage('Primary mobile number is required')
    .matches(/^\d{10}$/).withMessage('Mobile number must be exactly 10 digits'),
  // Customer fields — required only when customer does not exist yet
  body('name').optional({ nullable: true }).trim(),
  body('aadhaarNumber')
    .optional({ nullable: true })
    .trim()
    .isLength({ min: 12, max: 12 }).withMessage('Aadhaar must be 12 digits')
    .isNumeric().withMessage('Aadhaar must contain only numbers'),
  body('addresses').optional({ nullable: true }).isArray(),
  ...addressValidator('addresses'),
  body('lendData').notEmpty().withMessage('Lend data is required').isObject().withMessage('lendData must be an object'),
  body('lendData.lendAmount')
    .notEmpty().withMessage('Lend amount is required')
    .isNumeric().withMessage('Lend amount must be a number')
    .custom((v) => v > 0).withMessage('Lend amount must be greater than 0'),
  body('lendData.endDate')
    .notEmpty().withMessage('End date is required')
    .isISO8601().withMessage('Invalid date format')
    .custom((v) => new Date(v) > new Date()).withMessage('End date must be in the future'),
  body('lendData.remarks').optional({ nullable: true }).trim(),
  body('lendData.hasGst').optional().isBoolean().withMessage('hasGst must be a boolean'),
  body('lendData.gstInvoiceNumber')
    .optional({ nullable: true }).trim()
    .custom((val, { req }) => {
      if (req.body.lendData?.hasGst === true && !val)
        throw new Error('GST invoice number is required when hasGst is true');
      return true;
    }),
  body('lendData.gstBillFile')
    .optional({ nullable: true }).trim()
    .custom((val, { req }) => {
      if (req.body.lendData?.hasGst === true && !val && !req.file)
        throw new Error('GST bill file is required when hasGst is true');
      return true;
    }),
  handle,
];

const lendOtpVerifyValidator = [
  body('primaryMobile')
    .trim().notEmpty().withMessage('Primary mobile number is required')
    .matches(/^\d{10}$/).withMessage('Mobile number must be exactly 10 digits'),
  body('otp')
    .trim().notEmpty().withMessage('OTP is required')
    .isLength({ min: 4, max: 4 }).withMessage('OTP must be 4 digits')
    .isNumeric().withMessage('OTP must contain only numbers'),
  handle,
];

const lendSummaryValidator = [
  body('primaryMobile')
    .trim().notEmpty().withMessage('Primary mobile number is required')
    .matches(/^\d{10}$/).withMessage('Mobile number must be exactly 10 digits'),
  body('totalLend').optional().isBoolean(),
  body('completed').optional().isBoolean(),
  body('overdue').optional().isBoolean(),
  handle,
];

module.exports = { createLendValidator, mongoIdParamValidator, mobileParamValidator, lendOtpRequestValidator, lendOtpVerifyValidator, lendSummaryValidator };
