const ApiResponse = require('../models/response.model');

const TIMEOUT_MS        = parseInt(process.env.REQUEST_TIMEOUT_MS) || 30000; // 30s
const UPLOAD_TIMEOUT_MS = parseInt(process.env.UPLOAD_TIMEOUT_MS)  || 60000; // 60s

const _createTimeout = (ms) => (req, res, next) => {
  let timedOut = false;

  const timer = setTimeout(() => {
    if (res.headersSent) return;
    timedOut = true;
    res.status(408).json(ApiResponse.error('Request timeout. Please try again.'));
  }, ms);

  const clear = () => {
    if (!timedOut) clearTimeout(timer);
  };

  res.on('finish', clear);
  res.on('close',  clear);
  next();
};

const timeout       = _createTimeout(TIMEOUT_MS);
const uploadTimeout = _createTimeout(UPLOAD_TIMEOUT_MS);

module.exports = { timeout, uploadTimeout };
