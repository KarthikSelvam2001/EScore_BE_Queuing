const { body, param } = require('express-validator');
const { validationResult } = require('express-validator');
const { HTTP_STATUS } = require('../utils/constants');
const ApiResponse = require('../models/response.model');

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json(ApiResponse.error(errors.array()[0].msg));
  }
  next();
};

const createOrganizationValidator = [
  body('name').trim().notEmpty().withMessage('Organization name is required'),

  body('code')
    .trim()
    .notEmpty()
    .withMessage('Organization code is required')
    .matches(/^[A-Z0-9_]+$/)
    .withMessage('Code must contain only uppercase letters, numbers, and underscores'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Invalid email address')
    .normalizeEmail(),

  body('phone')
    .optional({ nullable: true })
    .trim()
    .isMobilePhone()
    .withMessage('Invalid phone number'),

  body('address').optional({ nullable: true }).trim(),

  body('logo').optional({ nullable: true }).trim().isURL().withMessage('Logo must be a valid URL'),

  body('website')
    .optional({ nullable: true })
    .trim()
    .isURL()
    .withMessage('Website must be a valid URL'),

  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('Status must be active or inactive'),

  handleValidation,
];

const updateOrganizationValidator = [
  param('id').isMongoId().withMessage('Invalid organization ID'),

  body('name').optional().trim().notEmpty().withMessage('Organization name cannot be empty'),

  body('code')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Code cannot be empty')
    .matches(/^[A-Z0-9_]+$/)
    .withMessage('Code must contain only uppercase letters, numbers, and underscores'),

  body('email')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Email cannot be empty')
    .isEmail()
    .withMessage('Invalid email address')
    .normalizeEmail(),

  body('phone')
    .optional({ nullable: true })
    .trim()
    .isMobilePhone()
    .withMessage('Invalid phone number'),

  body('address').optional({ nullable: true }).trim(),

  body('logo').optional({ nullable: true }).trim().isURL().withMessage('Logo must be a valid URL'),

  body('website')
    .optional({ nullable: true })
    .trim()
    .isURL()
    .withMessage('Website must be a valid URL'),

  handleValidation,
];

const updateStatusValidator = [
  param('id').isMongoId().withMessage('Invalid organization ID'),

  body('status')
    .trim()
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['active', 'inactive'])
    .withMessage('Status must be active or inactive'),

  handleValidation,
];

const mongoIdParamValidator = [param('id').isMongoId().withMessage('Invalid ID'), handleValidation];

module.exports = {
  createOrganizationValidator,
  updateOrganizationValidator,
  updateStatusValidator,
  mongoIdParamValidator,
};
