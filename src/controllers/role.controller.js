const roleService = require('../services/role.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

class RoleController {
  async getAll(req, res, next) {
    try {
      const roles = await roleService.getAll();
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: 'Roles fetched successfully', roles }));
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const role = await roleService.getById(req.params.id);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: 'Role fetched successfully', role }));
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const role = await roleService.create(req.body);
      auditLogService.log({
        userId: req.user?._id,
        action: 'create',
        module: 'role',
        newData: role,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: 'Role created successfully', role }));
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const old = await roleService.getById(req.params.id);
      const role = await roleService.update(req.params.id, req.body);
      auditLogService.log({
        userId: req.user?._id,
        action: 'update',
        module: 'role',
        oldData: old,
        newData: role,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: 'Role updated successfully', role }));
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const old = await roleService.getById(req.params.id);
      await roleService.remove(req.params.id);
      auditLogService.log({
        userId: req.user?._id,
        action: 'delete',
        module: 'role',
        oldData: old,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.ROLE_DELETED }));
    } catch (error) {
      next(error);
    }
  }

  async assignPermissions(req, res, next) {
    try {
      const old = await roleService.getById(req.params.id);
      const role = await roleService.assignPermissions(req.params.id, req.body.permissions);
      auditLogService.log({
        userId: req.user?._id,
        action: 'permission_change',
        module: 'role',
        oldData: { permissions: old.permissions },
        newData: { permissions: role.permissions },
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.PERMISSIONS_ASSIGNED, role }));
    } catch (error) {
      next(error);
    }
  }

  // PATCH /roles/:id/permissions — add or remove a single permission
  async updatePermission(req, res, next) {
    try {
      const old = await roleService.getById(req.params.id);
      const role = await roleService.updatePermission(
        req.params.id,
        req.body.permissionId,
        req.body.action
      );
      auditLogService.log({
        userId: req.user?._id,
        action: 'permission_change',
        module: 'role',
        oldData: { permissions: old.permissions },
        newData: { permissions: role.permissions },
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.PERMISSIONS_ASSIGNED, role }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new RoleController();
