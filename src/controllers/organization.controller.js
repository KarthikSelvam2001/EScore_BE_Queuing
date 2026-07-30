const organizationService = require('../services/organization.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS } = require('../utils/constants');

class OrganizationController {
  async getAll(req, res, next) {
    try {
      const organizations = await organizationService.getAll();
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ organizations }));
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const organization = await organizationService.getById(req.params.id);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ organization }));
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const organization = await organizationService.create(req.body);
      auditLogService.log({
        userId: req.user?._id,
        action: 'create',
        module: 'organization',
        newData: organization,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ organization }));
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const old = await organizationService.getById(req.params.id);
      const organization = await organizationService.update(req.params.id, req.body);
      auditLogService.log({
        userId: req.user?._id,
        action: 'update',
        module: 'organization',
        oldData: old,
        newData: organization,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ organization }));
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const old = await organizationService.getById(req.params.id);
      await organizationService.remove(req.params.id);
      auditLogService.log({
        userId: req.user?._id,
        action: 'delete',
        module: 'organization',
        oldData: old,
        ipAddress: req.ip,
      });
      res
        .status(HTTP_STATUS.OK)
        .json(ApiResponse.success({ message: 'Organization deleted successfully' }));
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req, res, next) {
    try {
      const old = await organizationService.getById(req.params.id);
      const organization = await organizationService.updateStatus(req.params.id, req.body.status);
      auditLogService.log({
        userId: req.user?._id,
        action: 'status_change',
        module: 'organization',
        oldData: { status: old.status },
        newData: { status: organization.status },
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ organization }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new OrganizationController();
