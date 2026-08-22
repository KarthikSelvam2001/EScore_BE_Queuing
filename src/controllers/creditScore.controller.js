const creditScoreService = require('../services/creditScore.service');
const auditLogService = require('../services/auditLog.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

const requestOtp = async (req, res, next) => {
  try {
    const data = await creditScoreService.requestOtp(req.body.mobileNumber);
    auditLogService.log({
      userId: req.user._id,
      action: 'otp_request',
      module: 'credit_score',
      newData: { mobileNumber: req.body.mobileNumber },
      ipAddress: req.ip,
    });
    res.status(HTTP_STATUS.OK).json(ApiResponse.success(data));
  } catch (error) {
    next(error);
  }
};

const verifyOtp = async (req, res, next) => {
  try {
    const data = await creditScoreService.verifyOtp(req.body.mobileNumber, req.body.otp);
    auditLogService.log({
      userId: req.user._id,
      action: 'credit_score_view',
      module: 'credit_score',
      newData: {
        mobileNumber: req.body.mobileNumber,
        creditScore: data.creditScore,
        scoreLabel: data.scoreLabel,
      },
      ipAddress: req.ip,
    });
    res.status(HTTP_STATUS.OK).json(ApiResponse.success(data));
  } catch (error) {
    next(error);
  }
};

module.exports = { requestOtp, verifyOtp };
