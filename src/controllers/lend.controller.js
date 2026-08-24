const lendService = require('../services/lend.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');
const { deleteUploadedFile } = require('../middleware/upload.middleware');

const create = async (req, res, next) => {
  try {
    if (req.file) req.body.gstBillFile = `/uploads/gst-bills/${req.file.filename}`;
    const lend = await lendService.create(req.body, req.user._id, req.user.shopId);
    auditLogService.log({ userId: req.user._id, action: 'create', module: 'lend', newData: { lendId: lend.lendId, lendAmount: lend.lendAmount }, ipAddress: req.ip });
    res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: MESSAGES.LEND_CREATED, lend }));
  } catch (error) {
    deleteUploadedFile(req);
    next(error);
  }
};

const getAll = async (req, res, next) => {
  try {
    const { docs, pagination } = await lendService.getAll(req.user, req.query);
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.LENDS_FETCHED, lends: docs, pagination }));
  } catch (error) {
    next(error);
  }
};

const getById = async (req, res, next) => {
  try {
    const lend = await lendService.getById(req.params.id, req.user);
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.LEND_FETCHED, lend }));
  } catch (error) {
    next(error);
  }
};

const requestOtp = async (req, res, next) => {
  try {
    if (req.file) {
      const lendData = typeof req.body.lendData === 'object' ? req.body.lendData : {};
      req.body.lendData = { ...lendData, gstBillFile: `/uploads/gst-bills/${req.file.filename}` };
    }
    const { primaryMobile, lendData, name, aadhaarNumber, addresses } = req.body;
    const result = await lendService.requestOtp(primaryMobile, lendData, req.user._id, req.user.shopId, { name, aadhaarNumber, addresses });
    res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
  } catch (error) {
    deleteUploadedFile(req);
    next(error);
  }
};

const verifyOtpAndCreate = async (req, res, next) => {
  try {
    const { primaryMobile, otp } = req.body;
    const result = await lendService.verifyOtpAndCreate(primaryMobile, otp, req.user._id);
    auditLogService.log({ userId: req.user._id, action: 'create', module: 'lend', newData: { lendId: result.lend?.lendId, primaryMobile }, ipAddress: req.ip });
    res.status(HTTP_STATUS.CREATED).json(ApiResponse.success(result));
  } catch (error) {
    next(error);
  }
};

const getSummary = async (req, res, next) => {
  try {
    const { primaryMobile, totalLend, closed, overdue } = req.body;
    const result = await lendService.getSummary(primaryMobile, { totalLend, closed, overdue });
    res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
  } catch (error) {
    next(error);
  }
};

const getByCustomerMobile = async (req, res, next) => {
  try {
    const result = await lendService.getByCustomerMobile(req.params.mobile);
    res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
  } catch (error) {
    next(error);
  }
};

const remove = async (req, res, next) => {
  try {
    await lendService.remove(req.params.id, req.user);
    auditLogService.log({ userId: req.user._id, action: 'delete', module: 'lend', newData: { lendId: req.params.id }, ipAddress: req.ip });
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.LEND_DELETED }));
  } catch (error) {
    next(error);
  }
};

const addPayment = async (req, res, next) => {
  try {
    const lend = await lendService.addPayment(req.params.id, req.body, req.user._id, req.user);
    auditLogService.log({ userId: req.user._id, action: 'payment_add', module: 'lend', newData: { lendId: req.params.id, amount: req.body.amount }, ipAddress: req.ip });
    res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: MESSAGES.PAYMENT_ADDED, lend }));
  } catch (error) {
    next(error);
  }
};

const requestPaymentOtp = async (req, res, next) => {
  try {
    const result = await lendService.requestPaymentOtp(req.params.id, req.body, req.user._id);
    res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
  } catch (error) {
    next(error);
  }
};

const verifyPaymentOtp = async (req, res, next) => {
  try {
    const { otp } = req.body;
    const lend = await lendService.verifyPaymentOtp(req.params.id, otp, req.user._id);
    res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: MESSAGES.PAYMENT_ADDED, lend }));
  } catch (error) {
    next(error);
  }
};

const updatePayment = async (req, res, next) => {
  try {
    const lend = await lendService.updatePayment(req.params.id, req.params.paymentId, req.body, req.user._id);
    auditLogService.log({ userId: req.user._id, action: 'payment_update', module: 'lend', newData: { lendId: req.params.id, paymentId: req.params.paymentId, amount: req.body.amount }, ipAddress: req.ip });
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.PAYMENT_UPDATED, lend }));
  } catch (error) {
    next(error);
  }
};

const deletePayment = async (req, res, next) => {
  try {
    const lend = await lendService.deletePayment(req.params.id, req.params.paymentId, req.user._id);
    auditLogService.log({ userId: req.user._id, action: 'payment_delete', module: 'lend', newData: { lendId: req.params.id, paymentId: req.params.paymentId }, ipAddress: req.ip });
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.PAYMENT_DELETED, lend }));
  } catch (error) {
    next(error);
  }
};

module.exports = { create, getAll, getById, remove, requestOtp, verifyOtpAndCreate, getSummary, getByCustomerMobile, requestPaymentOtp, verifyPaymentOtp, addPayment, updatePayment, deletePayment };
