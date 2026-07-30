const { validationResult } = require('express-validator');
const authService = require('../services/auth.service');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

class AuthController {
  _validate(req, res) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(HTTP_STATUS.BAD_REQUEST).json(ApiResponse.error({ fields: errors.array() }));
      return false;
    }
    return true;
  }

  _validateSimple(req, res) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(HTTP_STATUS.BAD_REQUEST).json(ApiResponse.error(errors.array()[0].msg));
      return false;
    }
    return true;
  }

  async register(req, res, next) {
    try {
      if (!this._validateSimple(req, res)) return;
      const { confirmPassword, ...data } = req.body;
      const user = await authService.register(data);
      res
        .status(HTTP_STATUS.CREATED)
        .json(ApiResponse.success({ message: MESSAGES.REGISTER_SUCCESS, user }));
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      if (!this._validateSimple(req, res)) return;
      const { usernameOrMobile, password } = req.body;
      const result = await authService.login(usernameOrMobile, password);
      res
        .status(HTTP_STATUS.OK)
        .json(ApiResponse.success({ message: MESSAGES.LOGIN_SUCCESS, ...result }));
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req, res, next) {
    try {
      if (!this._validateSimple(req, res)) return;
      const { refreshToken } = req.body;
      const result = await authService.refreshToken(refreshToken);
      res
        .status(HTTP_STATUS.OK)
        .json(ApiResponse.success({ message: MESSAGES.TOKEN_REFRESHED, ...result }));
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      if (!this._validateSimple(req, res)) return;
      const { mobileNumber } = req.body;
      const result = await authService.forgotPassword(mobileNumber);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  }

  async verifyOtp(req, res, next) {
    try {
      if (!this._validateSimple(req, res)) return;
      const { mobileNumber, otp } = req.body;
      const result = await authService.verifyOtp(mobileNumber, otp);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      if (!this._validateSimple(req, res)) return;
      const { mobileNumber, newPassword } = req.body;
      const result = await authService.resetPassword(mobileNumber, newPassword);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req, res, next) {
    try {
      if (!this._validateSimple(req, res)) return;
      const { mobileNumber, oldPassword, newPassword } = req.body;
      const result = await authService.changePassword(mobileNumber, oldPassword, newPassword);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res, next) {
    try {
      if (!this._validateSimple(req, res)) return;
      const { refreshToken } = req.body;
      const result = await authService.logout(req.user._id, refreshToken);
      res.status(HTTP_STATUS.OK).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  }

  async validateToken(req, res, next) {
    try {
      const result = await authService.validateToken(req.token);
      res
        .status(HTTP_STATUS.OK)
        .json(ApiResponse.success({ message: MESSAGES.TOKEN_VALID, ...result }));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
