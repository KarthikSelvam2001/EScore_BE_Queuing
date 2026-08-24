const path = require('path');
const userService = require('../services/user.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');
const { deleteUploadedFile } = require('../middleware/upload.middleware');

class UserController {
  async create(req, res, next) {
    try {
      if (req.file) req.body.profilePhoto = `/uploads/profiles/${path.basename(req.file.filename)}`;
      const user = await userService.create(req.body, req.user);
      auditLogService.log({ userId: req.user._id, action: 'create', module: 'user', newData: user, ipAddress: req.ip });
      res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: MESSAGES.USER_CREATED, user }));
    } catch (error) {
      deleteUploadedFile(req);
      next(error);
    }
  }

  async getFilterCreators(req, res, next) {
    try {
      const { creators, pagination } = await userService.getFilterCreators(req.user, req.query);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USERS_FETCHED, creators, pagination }));
    } catch (error) {
      next(error);
    }
  }

  async getAll(req, res, next) {
    try {
      const { users, pagination } = await userService.getAll(req.user, req.query);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USERS_FETCHED, users, pagination }));
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const user = await userService.getById(req.params.id, req.user);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USER_FETCHED, user }));
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      if (req.file) req.body.profilePhoto = `/uploads/profiles/${path.basename(req.file.filename)}`;
      const old = await userService.getById(req.params.id, req.user);
      const user = await userService.update(req.params.id, req.body, req.user);
      auditLogService.log({ userId: req.user._id, action: 'update', module: 'user', oldData: old, newData: user, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USER_UPDATED, user }));
    } catch (error) {
      deleteUploadedFile(req);
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const old = await userService.getById(req.params.id, req.user);
      await userService.remove(req.params.id, req.user);
      auditLogService.log({ userId: req.user._id, action: 'delete', module: 'user', oldData: old, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USER_DELETED }));
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req, res, next) {
    try {
      const isActive = req.body.isActive === true || req.body.isActive === 'true';
      const old = await userService.getById(req.params.id, req.user);
      const user = await userService.updateStatus(req.params.id, isActive, req.user);
      auditLogService.log({ userId: req.user._id, action: 'status_change', module: 'user', oldData: { isActive: old.isActive }, newData: { isActive: user.isActive }, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: isActive ? MESSAGES.USER_ACTIVATED : MESSAGES.USER_DEACTIVATED, user }));
    } catch (error) {
      next(error);
    }
  }

  async updateSettings(req, res, next) {
    try {
      const user = await userService.updateSettings(req.user._id, req.body);
      auditLogService.log({ userId: req.user._id, action: 'settings_update', module: 'user', newData: req.body, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.SETTINGS_UPDATED, user }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserController();
