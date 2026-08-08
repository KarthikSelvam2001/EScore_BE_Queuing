const permissionService = require('../services/permission.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

class PermissionController {
  async getAll(req, res, next) {
    try {
      const permissions = await permissionService.getAll();
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: 'Permissions fetched successfully', permissions }));
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const permission = await permissionService.getById(req.params.id);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: 'Permission fetched successfully', permission }));
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const permission = await permissionService.create(req.body);
      auditLogService.log({
        userId: req.user?._id,
        action: 'create',
        module: 'permission',
        newData: permission,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: 'Permission created successfully', permission }));
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const old = await permissionService.getById(req.params.id);
      const permission = await permissionService.update(req.params.id, req.body);
      auditLogService.log({
        userId: req.user?._id,
        action: 'update',
        module: 'permission',
        oldData: old,
        newData: permission,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: 'Permission updated successfully', permission }));
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const old = await permissionService.getById(req.params.id);
      await permissionService.remove(req.params.id);
      auditLogService.log({
        userId: req.user?._id,
        action: 'delete',
        module: 'permission',
        oldData: old,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.PERMISSION_DELETED }));
    } catch (error) {
      next(error);
    }
  }

  async seedDefaults(req, res, next) {
    try {
      const result = await permissionService.seedDefaults();
      auditLogService.log({
        userId: req.user?._id,
        action: 'create',
        module: 'permission',
        newData: { seeded: true },
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: MESSAGES.PERMISSIONS_SEEDED, result }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PermissionController();
