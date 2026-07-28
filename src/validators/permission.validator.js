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

const createPermissionValidator = [
  body('module')
    .trim()
    .notEmpty()
    .withMessage('Module is required')
    .isAlpha()
    .withMessage('Module must contain only letters'),

  body('action')
    .trim()
    .notEmpty()
    .withMessage('Action is required')
    .isAlpha()
    .withMessage('Action must contain only letters'),

  body('description').optional({ nullable: true }).trim(),

  handleValidation,
];

const updatePermissionValidator = [
  param('id').isMongoId().withMessage('Invalid permission ID'),

  body('module')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Module cannot be empty')
    .isAlpha()
    .withMessage('Module must contain only letters'),

  body('action')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Action cannot be empty')
    .isAlpha()
    .withMessage('Action must contain only letters'),

  body('description').optional({ nullable: true }).trim(),

  handleValidation,
];

const mongoIdParamValidator = [
  param('id').isMongoId().withMessage('Invalid ID'),
  handleValidation,
];

module.exports = {
  createPermissionValidator,
  updatePermissionValidator,
  mongoIdParamValidator,
};
