const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

class AuditLogController {
  async getAll(req, res, next) {
    try {
      const { userId, module, action, from, to, page, limit } = req.query;
      const result = await auditLogService.getAll({ userId, module, action, from, to, page, limit });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.AUDIT_LOGS_FETCHED, ...result }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuditLogController();
