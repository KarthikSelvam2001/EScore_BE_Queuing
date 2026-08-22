const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const config = require('./env.config');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

const limiter = rateLimit({
  windowMs: config.RATE_LIMIT_WINDOW_MS,
  max: config.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.endsWith('/health'),
  keyGenerator: (req) => req.ip,
  message: {
    success: false,
    error: MESSAGES.RATE_LIMIT,
  },
  statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
});

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  : [];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.length === 0 || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const err = new Error(`CORS: origin '${origin}' not allowed`);
    err.statusCode = 403;
    callback(err);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-API-Key', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 200, // Some browsers (IE11) choke on 204
  preflightContinue: false,
};

module.exports = {
  helmet: helmet({ contentSecurityPolicy: false }),
  cors: cors(corsOptions),
  corsOptions,
  limiter,
};
