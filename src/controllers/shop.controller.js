const path = require('path');
const shopService = require('../services/shop.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');
const { deleteUploadedFile } = require('../middleware/upload.middleware');

class ShopController {
  async getAll(req, res, next) {
    try {
      const { docs, pagination } = await shopService.getAll(req.user, req.query);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.SHOP_FETCHED_ALL, shops: docs, pagination }));
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const shop = await shopService.getById(req.params.id);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.SHOP_FETCHED, shop }));
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      if (req.file) req.body.shopLogo = `/uploads/shop-logos/${path.basename(req.file.filename)}`;
      const { shop, user } = await shopService.create(req.body, req.user);
      auditLogService.log({ userId: req.user?._id, action: 'create', module: 'shop', newData: shop, ipAddress: req.ip });
      res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: MESSAGES.SHOP_CREATED, shop, user }));
    } catch (error) {
      deleteUploadedFile(req);
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      if (req.file) req.body.shopLogo = `/uploads/shop-logos/${path.basename(req.file.filename)}`;
      const old = await shopService.getById(req.params.id);
      const shop = await shopService.update(req.params.id, req.body, req.user);
      auditLogService.log({ userId: req.user?._id, action: 'update', module: 'shop', oldData: old, newData: shop, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.SHOP_UPDATED, shop }));
    } catch (error) {
      deleteUploadedFile(req);
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const old = await shopService.getById(req.params.id);
      await shopService.remove(req.params.id, req.user);
      auditLogService.log({ userId: req.user?._id, action: 'delete', module: 'shop', oldData: old, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.ORG_DELETED }));
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req, res, next) {
    try {
      const old = await shopService.getById(req.params.id);
      const shop = await shopService.updateStatus(req.params.id, req.body.status, req.user);
      auditLogService.log({ userId: req.user?._id, action: 'status_change', module: 'shop', oldData: { status: old.status }, newData: { status: shop.status }, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.ORG_STATUS_UPDATED, shop }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ShopController();
