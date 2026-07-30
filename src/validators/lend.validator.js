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

const createLendValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('aadhaarNumber')
    .trim()
    .notEmpty()
    .withMessage('Aadhaar number is required')
    .isLength({ min: 12, max: 12 })
    .withMessage('Aadhaar must be 12 digits')
    .isNumeric()
    .withMessage('Aadhaar must contain only numbers'),
  body('endDate')
    .notEmpty()
    .withMessage('End date is required')
    .isISO8601()
    .withMessage('Invalid date format')
    .custom((v) => new Date(v) > new Date())
    .withMessage('End date must be in the future'),
  body('totalAmount')
    .notEmpty()
    .withMessage('Total amount is required')
    .isNumeric()
    .withMessage('Total amount must be a number')
    .custom((v) => v > 0)
    .withMessage('Total amount must be greater than 0'),
  body('lendAmount')
    .notEmpty()
    .withMessage('Lend amount is required')
    .isNumeric()
    .withMessage('Lend amount must be a number')
    .custom((v) => v > 0)
    .withMessage('Lend amount must be greater than 0')
    .custom((v, { req }) => v <= req.body.totalAmount)
    .withMessage('Lend amount cannot exceed total amount'),
  body('remarks').trim().notEmpty().withMessage('Remarks is required'),
  body('phoneNumber')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .isMobilePhone()
    .withMessage('Invalid phone number'),
  body('gstInvoiceNumber').optional({ nullable: true }).trim(),
  body('gstBillFile').optional({ nullable: true }).trim(),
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

module.exports = { createLendValidator, mongoIdParamValidator };
