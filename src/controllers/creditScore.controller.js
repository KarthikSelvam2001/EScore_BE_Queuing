const creditScoreService = require('../services/creditScore.service');
const ApiResponse        = require('../models/response.model');
const { HTTP_STATUS }    = require('../utils/constants');

const requestOtp = async (req, res) => {
  const data = await creditScoreService.requestOtp(req.body.mobileNumber);
  res.status(HTTP_STATUS.OK).json(ApiResponse.success(data));
};

const verifyOtp = async (req, res) => {
  const data = await creditScoreService.verifyOtp(req.body.mobileNumber, req.body.otp);
  res.status(HTTP_STATUS.OK).json(ApiResponse.success(data));
};

module.exports = { requestOtp, verifyOtp };
