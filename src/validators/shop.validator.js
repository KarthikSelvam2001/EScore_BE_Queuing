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

const mobileRules = [
  body('mobileNumbers').isArray({ min: 1 }).withMessage('At least one mobile number is required'),
  body('mobileNumbers.*.number')
    .trim()
    .notEmpty()
    .withMessage('Mobile number is required')
    .matches(/^\d{10}$/)
    .withMessage('Mobile number must be exactly 10 digits'),
  body('mobileNumbers.*.isPrimary').isBoolean({ strict: false }).withMessage('isPrimary must be a boolean'),
];

const addressRules = [
  body('addresses').optional().isArray(),
  body('addresses.*.address').optional({ nullable: true }).trim(),
  body('addresses.*.pincode')
    .optional({ nullable: true })
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Pincode must be 6 digits'),
  body('addresses.*.city').optional({ nullable: true }).trim(),
  body('addresses.*.state').optional({ nullable: true }).trim(),
];

const createShopValidator = [
  parseArrayFields('mobileNumbers', 'addresses'),
  parseBooleanFields('hasGst'),
  body('name').trim().notEmpty().withMessage('Shop name is required'),
  body('personName').trim().notEmpty().withMessage('Person name is required'),
  body('aadhaarNumber')
    .optional({ nullable: true })
    .trim()
    .isLength({ min: 12, max: 12 })
    .withMessage('Aadhaar must be 12 digits')
    .isNumeric()
    .withMessage('Aadhaar must contain only numbers'),
  body('shopLogo').optional({ nullable: true }).trim(),
  ...mobileRules,
  ...addressRules,
  body('hasGst').optional().isBoolean().withMessage('hasGst must be a boolean'),
  body('gstNumber')
    .optional({ nullable: true })
    .trim()
    .custom((val, { req }) => {
      if (req.body.hasGst === true && !val) throw new Error('GST number is required when hasGst is true');
      return true;
    }),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Status must be active or inactive'),
  handle,
];

const updateShopValidator = [
  parseArrayFields('mobileNumbers', 'addresses'),
  parseBooleanFields('hasGst'),
  param('id').isMongoId().withMessage('Invalid shop ID'),
  body('name').optional().trim().notEmpty().withMessage('Shop name cannot be empty'),
  body('personName').optional().trim().notEmpty().withMessage('Person name cannot be empty'),
  body('aadhaarNumber')
    .optional({ nullable: true })
    .trim()
    .isLength({ min: 12, max: 12 })
    .withMessage('Aadhaar must be 12 digits')
    .isNumeric()
    .withMessage('Aadhaar must contain only numbers'),
  body('shopLogo').optional({ nullable: true }).trim(),
  body('mobileNumbers').optional().isArray(),
  body('mobileNumbers.*.number')
    .optional()
    .trim()
    .matches(/^\d{10}$/)
    .withMessage('Mobile number must be exactly 10 digits'),
  body('mobileNumbers.*.isPrimary').optional().isBoolean({ strict: false }),
  ...addressRules,
  body('hasGst').optional().isBoolean(),
  body('gstNumber').optional({ nullable: true }).trim(),
  handle,
];

const updateStatusValidator = [
  param('id').isMongoId().withMessage('Invalid shop ID'),
  body('status')
    .trim()
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['active', 'inactive'])
    .withMessage('Status must be active or inactive'),
  handle,
];

const mongoIdParamValidator = [param('id').isMongoId().withMessage('Invalid ID'), handle];

module.exports = {
  createShopValidator,
  updateShopValidator,
  updateStatusValidator,
  mongoIdParamValidator,
};
