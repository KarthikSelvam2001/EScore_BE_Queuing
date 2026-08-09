const jwt = require('jsonwebtoken');
const config = require('../config/env.config');
const ApiResponse = require('../models/response.model');
const userRepository = require('../repositories/user.repository');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

const _extractToken = (req) => {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }
  return null;
};

// Protects routes — verifies JWT and attaches user to req
const authenticateJwt = async (req, res, next) => {
  const token = _extractToken(req);

  if (!token) {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json(ApiResponse.error(MESSAGES.TOKEN_REQUIRED));
  }

  try {
    const decoded = jwt.verify(token, config.JWT_SECRET);
    const user = await userRepository.findById(decoded.sub);

    if (!user) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json(ApiResponse.error(MESSAGES.USER_NOT_FOUND));
    }

    if (!user.isActive) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json(ApiResponse.error(MESSAGES.ACCOUNT_DEACTIVATED));
    }

    req.user = user;
    next();
  } catch {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json(ApiResponse.error(MESSAGES.INVALID_TOKEN));
  }
};

// Extracts token for /validate-token endpoint — does not block request
const extractToken = (req, res, next) => {
  const token = _extractToken(req);

  if (!token) {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json(ApiResponse.error(MESSAGES.TOKEN_REQUIRED));
  }

  req.token = token;
  next();
};

module.exports = { authenticateJwt, extractToken };
