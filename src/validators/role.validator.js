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

const createRoleValidator = [
  body('roleName').trim().notEmpty().withMessage('Role name is required'),

  body('roleCode')
    .trim()
    .notEmpty()
    .withMessage('Role code is required')
    .matches(/^[A-Z0-9_]+$/)
    .withMessage('Role code must contain only uppercase letters, numbers, and underscores'),

  body('description').optional({ nullable: true }).trim(),

  body('organizationId')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('Invalid organization ID'),

  body('permissions')
    .optional()
    .isArray()
    .withMessage('Permissions must be an array')
    .custom((arr) => arr.every((id) => /^[a-f\d]{24}$/i.test(id)))
    .withMessage('Each permission must be a valid ID'),

  body('isSystemRole').optional().isBoolean().withMessage('isSystemRole must be a boolean'),

  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),

  handleValidation,
];

const updateRoleValidator = [
  param('id').isMongoId().withMessage('Invalid role ID'),

  body('roleName').optional().trim().notEmpty().withMessage('Role name cannot be empty'),

  body('roleCode')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Role code cannot be empty')
    .matches(/^[A-Z0-9_]+$/)
    .withMessage('Role code must contain only uppercase letters, numbers, and underscores'),

  body('description').optional({ nullable: true }).trim(),

  body('organizationId')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('Invalid organization ID'),

  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),

  handleValidation,
];

const assignPermissionsValidator = [
  param('id').isMongoId().withMessage('Invalid role ID'),

  body('permissions')
    .isArray({ min: 1 })
    .withMessage('Permissions must be a non-empty array')
    .custom((arr) => arr.every((id) => /^[a-f\d]{24}$/i.test(id)))
    .withMessage('Each permission must be a valid ID'),

  handleValidation,
];

const mongoIdParamValidator = [
  param('id').isMongoId().withMessage('Invalid ID'),
  handleValidation,
];

module.exports = {
  createRoleValidator,
  updateRoleValidator,
  assignPermissionsValidator,
  mongoIdParamValidator,
};
