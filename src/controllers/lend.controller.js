const lendService = require('../services/lend.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS } = require('../utils/constants');

const create = async (req, res, next) => {
  try {
    const lend = await lendService.create(req.body, req.user._id, req.user.organizationId);
    auditLogService.log({
      userId: req.user._id,
      action: 'create',
      module: 'lend',
      newData: lend.toObject ? lend.toObject() : lend,
      ipAddress: req.ip,
    });
    res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ lend }));
  } catch (error) {
    next(error);
  }
};

const getAll = async (req, res, next) => {
  try {
    const lends = await lendService.getAll(req.user);
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ lends }));
  } catch (error) {
    next(error);
  }
};

const getById = async (req, res, next) => {
  try {
    const lend = await lendService.getById(req.params.id);
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ lend }));
  } catch (error) {
    next(error);
  }
};

module.exports = { create, getAll, getById };
