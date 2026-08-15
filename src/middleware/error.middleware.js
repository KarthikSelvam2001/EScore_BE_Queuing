const logger = require('../utils/logger');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');
const ApiResponse = require('../models/response.model');
const config = require('../config/env.config');

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  : [];

const _setCorsHeaders = (req, res) => {
  const origin = req.headers.origin;
  if (!origin) return;
  if (allowedOrigins.length === 0 || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
};

const errorHandler = (err, req, res, _next) => {
  _setCorsHeaders(req, res);

  logger.error('Error occurred', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  const statusCode = err.statusCode || err.status || HTTP_STATUS.INTERNAL_ERROR;
  const message = config.NODE_ENV === 'production' ? MESSAGES.SERVER_ERROR : err.message;

  res.status(statusCode).json(ApiResponse.error(message));
};

const notFoundHandler = (req, res) => {
  _setCorsHeaders(req, res);
  res.status(HTTP_STATUS.NOT_FOUND).json(ApiResponse.error(MESSAGES.ROUTE_NOT_FOUND));
};

module.exports = { errorHandler, notFoundHandler };
