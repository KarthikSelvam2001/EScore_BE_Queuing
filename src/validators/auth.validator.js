const { body } = require('express-validator');
const { AUTH } = require('../utils/constants');

const mobileRule = (field) =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage('Mobile number is required')
    .matches(/^\d{10}$/)
    .withMessage('Mobile number must be exactly 10 digits');

const registerValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),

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
    .isBoolean()
    .withMessage('isPrimary must be a boolean'),

  body('aadhaarNumber')
    .optional({ nullable: true })
    .trim()
    .isLength({ min: 12, max: 12 })
    .withMessage('Aadhaar must be 12 digits')
    .isNumeric()
    .withMessage('Aadhaar must contain only numbers'),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage(
      'Password must contain at least one uppercase letter, one lowercase letter, and one number'
    ),

  body('confirmPassword')
    .notEmpty()
    .withMessage('Confirm password is required')
    .custom((value, { req }) => {
      if (value !== req.body.password) throw new Error('Passwords do not match');
      return true;
    }),

  body('shopId')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('Invalid shop ID'),

  body('roleId').optional({ nullable: true }).isMongoId().withMessage('Invalid role ID'),
];

const loginValidator = [
  mobileRule('mobileNumber'),
  body('password').notEmpty().withMessage('Password is required'),
];

const refreshTokenValidator = [
  body('refreshToken').trim().notEmpty().withMessage('Refresh token is required'),
];

const forgotPasswordValidator = [mobileRule('mobileNumber')];

const verifyOtpValidator = [
  mobileRule('mobileNumber'),

  body('otp')
    .trim()
    .notEmpty()
    .withMessage('OTP is required')
    .isLength({ min: AUTH.OTP_LENGTH, max: AUTH.OTP_LENGTH })
    .withMessage(`OTP must be ${AUTH.OTP_LENGTH} digits`)
    .isNumeric()
    .withMessage('OTP must contain only numbers'),
];

const resetPasswordValidator = [
  mobileRule('mobileNumber'),

  body('newPassword')
    .notEmpty()
    .withMessage('New password is required')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage(
      'Password must contain at least one uppercase letter, one lowercase letter, and one number'
    ),

  body('confirmPassword')
    .notEmpty()
    .withMessage('Confirm password is required')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) throw new Error('Passwords do not match');
      return true;
    }),
];

const changePasswordValidator = [
  mobileRule('mobileNumber'),

  body('oldPassword').notEmpty().withMessage('Old password is required'),

  body('newPassword')
    .notEmpty()
    .withMessage('New password is required')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage(
      'Password must contain at least one uppercase letter, one lowercase letter, and one number'
    ),

  body('confirmPassword')
    .notEmpty()
    .withMessage('Confirm password is required')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) throw new Error('Passwords do not match');
      return true;
    }),
];

const logoutValidator = [
  body('refreshToken')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Refresh token cannot be empty if provided'),
];

module.exports = {
  registerValidator,
  loginValidator,
  refreshTokenValidator,
  forgotPasswordValidator,
  verifyOtpValidator,
  resetPasswordValidator,
  changePasswordValidator,
  logoutValidator,
};
