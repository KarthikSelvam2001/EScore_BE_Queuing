const { body } = require('express-validator');

const updateSettingsValidator = [
  body('isDark').optional().isBoolean().withMessage('isDark must be a boolean'),
  body('fontFamily').optional().isString().trim().notEmpty().withMessage('fontFamily must be a non-empty string'),
  body('fontSize').optional().isInt({ min: 8, max: 32 }).withMessage('fontSize must be between 8 and 32'),
  body('colorCode').optional().matches(/^#([0-9A-Fa-f]{6})$/).withMessage('colorCode must be a valid hex color'),
  body('brightness').optional().isInt({ min: 0, max: 100 }).withMessage('brightness must be between 0 and 100'),
  body('isDefault').optional().isBoolean().withMessage('isDefault must be a boolean'),
];

module.exports = { updateSettingsValidator };
