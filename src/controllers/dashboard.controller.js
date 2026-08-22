const dashboardService = require('../services/dashboard.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

const getDashboard = async (req, res, next) => {
  try {
    const data = await dashboardService.getDashboard(req.user);
    res.status(HTTP_STATUS.OK).json(ApiResponse.success({ message: MESSAGES.DASHBOARD_FETCHED, ...data }));
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboard };
