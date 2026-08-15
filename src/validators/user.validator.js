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

// Parses JSON-stringified array fields sent via multipart/form-data
const parseArrayFields = (...fields) => (req, res, next) => {
  fields.forEach((field) => {
    if (req.body[field] && typeof req.body[field] === 'string') {
      try { req.body[field] = JSON.parse(req.body[field]); } catch { /* leave as-is */ }
    }
  });
  next();
};

const mobileNumbersValidator = (required = true) => {
  const rules = [
    body('mobileNumbers.*.number')
      .trim()
      .notEmpty()
      .withMessage('Mobile number is required')
      .matches(/^\d{10}$/)
      .withMessage('Mobile number must be exactly 10 digits'),
    body('mobileNumbers.*.isPrimary')
      .isBoolean({ strict: false })
      .withMessage('isPrimary must be a boolean'),
  ];
  if (required) {
    rules.unshift(
      body('mobileNumbers').isArray({ min: 1 }).withMessage('At least one mobile number is required')
    );
  } else {
    rules.unshift(body('mobileNumbers').optional().isArray());
  }
  return rules;
};

const addressesValidator = (required = false) => {
  const rules = [
    body('addresses.*.address').optional({ nullable: true }).trim(),
    body('addresses.*.pincode')
      .optional({ nullable: true })
      .trim()
      .matches(/^\d{6}$/)
      .withMessage('Pincode must be 6 digits'),
    body('addresses.*.city').optional({ nullable: true }).trim(),
    body('addresses.*.state').optional({ nullable: true }).trim(),
  ];
  if (required) {
    rules.unshift(body('addresses').isArray({ min: 1 }).withMessage('At least one address is required'));
  } else {
    rules.unshift(body('addresses').optional().isArray());
  }
  return rules;
};

const createUserValidator = [
  parseArrayFields('mobileNumbers', 'addresses'),
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('aadhaarNumber')
    .optional({ nullable: true })
    .trim()
    .isLength({ min: 12, max: 12 })
    .withMessage('Aadhaar must be 12 digits')
    .isNumeric()
    .withMessage('Aadhaar must contain only numbers'),
  ...mobileNumbersValidator(true),
  ...addressesValidator(false),
  body('profilePhoto').optional({ nullable: true }).trim(),
  body('password')
    .optional()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain uppercase, lowercase, and a number'),
  body('roleId').optional({ nullable: true }).isMongoId().withMessage('Invalid role ID'),
  body('shopId').optional({ nullable: true }).isMongoId().withMessage('Invalid shop ID'),
  handle,
];

const updateUserValidator = [
  parseArrayFields('mobileNumbers', 'addresses'),
  param('id').isMongoId().withMessage('Invalid user ID'),
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('aadhaarNumber')
    .optional({ nullable: true })
    .trim()
    .isLength({ min: 12, max: 12 })
    .withMessage('Aadhaar must be 12 digits')
    .isNumeric()
    .withMessage('Aadhaar must contain only numbers'),
  ...mobileNumbersValidator(false),
  ...addressesValidator(false),
  body('profilePhoto').optional({ nullable: true }).trim(),
  handle,
];

const updateSettingsValidator = [
  body('isDark').optional().isBoolean().withMessage('isDark must be a boolean'),
  body('fontFamily').optional().isString().trim().notEmpty().withMessage('fontFamily must be a non-empty string'),
  body('fontSize').optional().isInt({ min: 8, max: 32 }).withMessage('fontSize must be between 8 and 32'),
  body('colorCode').optional().matches(/^#([0-9A-Fa-f]{6})$/).withMessage('colorCode must be a valid hex color'),
  body('brightness').optional().isInt({ min: 0, max: 100 }).withMessage('brightness must be between 0 and 100'),
  body('isDefault').optional().isBoolean().withMessage('isDefault must be a boolean'),
  handle,
];

const updateStatusValidator = [
  param('id').isMongoId().withMessage('Invalid user ID'),
  body('isActive').isBoolean().withMessage('isActive must be a boolean'),
  handle,
];

const mongoIdParamValidator = [param('id').isMongoId().withMessage('Invalid ID'), handle];

module.exports = {
  createUserValidator,
  updateUserValidator,
  updateStatusValidator,
  updateSettingsValidator,
  mongoIdParamValidator,
};
