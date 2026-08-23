const helpQueryService = require('../services/helpQuery.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

class HelpQueryController {
  async getAvailableRecipients(req, res, next) {
    try {
      const recipients = await helpQueryService.getAvailableRecipients(req.user);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.HELP_QUERY_RECIPIENTS_FETCHED, recipients }));
    } catch (error) { next(error); }
  }

  async create(req, res, next) {
    try {
      const query = await helpQueryService.create(req.body, req.user);
      auditLogService.log({ userId: req.user._id, action: 'query_create', module: 'help_query', newData: { queryId: query.queryId, message: query.message }, ipAddress: req.ip });
      res.status(HTTP_STATUS.CREATED).json(ApiResponse.success({ message: MESSAGES.HELP_QUERY_CREATED, query }));
    } catch (error) { next(error); }
  }

  async getAll(req, res, next) {
    try {
      const { queries, pagination } = await helpQueryService.getAll(req.user, req.query);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.HELP_QUERIES_FETCHED, queries, pagination }));
    } catch (error) { next(error); }
  }

  async getById(req, res, next) {
    try {
      const query = await helpQueryService.getById(req.params.id, req.user);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.HELP_QUERY_FETCHED, query }));
    } catch (error) { next(error); }
  }

  async markRead(req, res, next) {
    try {
      const query = await helpQueryService.markRead(req.params.id, req.user);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.HELP_QUERY_READ, query }));
    } catch (error) { next(error); }
  }

  async resolve(req, res, next) {
    try {
      const query = await helpQueryService.resolve(req.params.id, req.user);
      auditLogService.log({ userId: req.user._id, action: 'query_resolve', module: 'help_query', newData: { queryId: query.queryId }, ipAddress: req.ip });
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.HELP_QUERY_RESOLVED, query }));
    } catch (error) { next(error); }
  }

  async getUnreadCount(req, res, next) {
    try {
      const data = await helpQueryService.getUnreadCount(req.user);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.HELP_QUERY_UNREAD_COUNT_FETCHED, ...data }));
    } catch (error) { next(error); }
  }
}

module.exports = new HelpQueryController();
