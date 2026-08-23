const userOverviewService = require('../services/userOverview.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

class UserOverviewController {
  async getOverview(req, res, next) {
    try {
      const data = await userOverviewService.getUserOverview(req.params.id);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.USER_OVERVIEW_FETCHED, ...data }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserOverviewController();
