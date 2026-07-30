const lendService     = require('../services/lend.service');
const ApiResponse     = require('../models/response.model');
const { HTTP_STATUS } = require('../utils/constants');

const create = async (req, res) => {
  const lend = await lendService.create(req.body, req.user._id, req.user.organizationId);
  res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ lend }));
};

const getAll = async (req, res) => {
  const lends = await lendService.getAll(req.user);
  res.status(HTTP_STATUS.OK).json(ApiResponse.success({ lends }));
};

const getById = async (req, res) => {
  const lend = await lendService.getById(req.params.id);
  res.status(HTTP_STATUS.OK).json(ApiResponse.success({ lend }));
};

module.exports = { create, getAll, getById };
