const { validationResult } = require('express-validator');
const userService = require('../services/user.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

class UserController {
  async updateSettings(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json(ApiResponse.error(errors.array()[0].msg));
      }
      const user = await userService.updateSettings(req.user._id, req.body);
      auditLogService.log({
        userId: req.user._id,
        action: 'settings_update',
        module: 'user',
        newData: req.body,
        ipAddress: req.ip,
      });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.SETTINGS_UPDATED, user }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserController();
