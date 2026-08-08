const userShopService = require('../services/userShop.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

class UserShopController {
  async assign(req, res, next) {
    try {
      const result = await userShopService.assign(req.body.userId, req.body.shopIds);
      auditLogService.log({ userId: req.user._id, action: 'create', module: 'user_shop', newData: result, ipAddress: req.ip });
      res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: MESSAGES.USER_SHOP_ASSIGNED, ...result }));
    } catch (error) {
      next(error);
    }
  }

  async getByUserId(req, res, next) {
    try {
      const mappings = await userShopService.getByUserId(req.params.userId);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USER_SHOP_FETCHED_BY_USER, mappings }));
    } catch (error) {
      next(error);
    }
  }

  async getByShopId(req, res, next) {
    try {
      const mappings = await userShopService.getByShopId(req.params.shopId);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USER_SHOP_FETCHED_BY_SHOP, mappings }));
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      await userShopService.remove(req.params.id);
      auditLogService.log({ userId: req.user._id, action: 'delete', module: 'user_shop', newData: { id: req.params.id }, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USER_SHOP_REMOVED }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserShopController();
