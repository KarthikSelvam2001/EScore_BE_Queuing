require('express-async-errors');
const express = require('express');
const path = require('path');
const morgan = require('morgan');
const compression = require('compression');
const mongoSanitize = require('express-mongo-sanitize');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./src/config/swagger.config');
const config = require('./src/config/env.config');
const serverConfig = require('./src/config/server.config');
const routes = require('./src/routes');
const { errorHandler, notFoundHandler } = require('./src/middleware/error.middleware');
const { requestLogger } = require('./src/middleware/logger.middleware');
const { timeout, uploadTimeout } = require('./src/middleware/timeout.middleware');

const app = express();

// Trust Render/Railway/Heroku reverse proxy — required for correct IP in rate limiter
app.set('trust proxy', 1);

// CORS must be first — before helmet, limiter, everything
app.use(serverConfig.cors);
app.options('*', serverConfig.cors);

// Security & Middleware
app.use(serverConfig.helmet);
app.use(compression());
app.use(serverConfig.limiter);
app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true, limit: '6mb' }));
app.use(mongoSanitize());
app.use(morgan(config.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(requestLogger);

// Upload route timeouts (60s) — applied before global timeout
const isUploadRoute = (req) => {
  const p = req.path;
  const v = `/api/${config.API_VERSION}`;
  return (
    (p.startsWith(`${v}/users`)  && (req.method === 'POST' || req.method === 'PUT')) ||
    (p.startsWith(`${v}/shops`)  && (req.method === 'POST' || req.method === 'PUT')) ||
    (p.startsWith(`${v}/lends`)  &&  req.method === 'POST')
  );
};

app.use((req, res, next) => isUploadRoute(req) ? uploadTimeout(req, res, next) : timeout(req, res, next));

// Swagger Docs — available in all environments
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, { customSiteTitle: 'EScore API Docs' })
);

// Static uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use(`/api/${config.API_VERSION}`, routes);

// Error Handlers
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
