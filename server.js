const app = require('./app');
const config = require('./src/config/env.config');
const connectDB = require('./src/config/database');
const runSeed = require('./src/seeders/index');
const logger = require('./src/utils/logger');
const fs = require('fs');
const path = require('path');

const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

let server;

const startServer = async () => {
  try {

    logger.info('Connecting to MongoDB...');
    await connectDB();

    // logger.info('Running seeder...');
    // await runSeed();

    server = app.listen(config.PORT, () => {
      const base = `http://localhost:${config.PORT}/api/${config.API_VERSION}`;
      logger.info('='.repeat(60));
      logger.info('  EScore API — Started');
      logger.info('='.repeat(60));
      logger.info(`  Env      : ${config.NODE_ENV}`);
      logger.info(`  Port     : ${config.PORT}`);
      logger.info(`  Base URL : ${base}`);
      if (config.NODE_ENV !== 'production') {
        logger.info(`  Swagger  : http://localhost:${config.PORT}/api-docs`);
      }
      logger.info('='.repeat(60));
      logger.info('  Endpoints:');
      logger.info(`  GET    ${base}/health`);
      logger.info(`  POST   ${base}/auth/register`);
      logger.info(`  POST   ${base}/auth/login`);
      logger.info(`  POST   ${base}/auth/refresh-token`);
      logger.info(`  POST   ${base}/auth/forgot-password`);
      logger.info(`  POST   ${base}/auth/verify-otp`);
      logger.info(`  POST   ${base}/auth/reset-password`);
      logger.info(`  POST   ${base}/auth/change-password`);
      logger.info(`  POST   ${base}/auth/logout`);
      logger.info(`  GET    ${base}/auth/validate-token`);
      logger.info(`  CRUD   ${base}/shops`);
      logger.info(`  CRUD   ${base}/users`);
      logger.info(`  CRUD   ${base}/roles`);
      logger.info(`  CRUD   ${base}/permissions`);
      logger.info(`  CRUD   ${base}/lends`);
      logger.info(`  POST   ${base}/lends/request-otp`);
      logger.info(`  POST   ${base}/lends/verify-otp`);
      logger.info(`  POST   ${base}/lends/summary`);
      logger.info(`  POST   ${base}/credit-score/request-otp`);
      logger.info(`  POST   ${base}/credit-score/verify-otp`);
      logger.info(`  GET    ${base}/audit-logs`);
      logger.info('='.repeat(60));
    });

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        logger.error(`Port ${config.PORT} is already in use`);
      } else {
        logger.error('Server error', { error: error.message });
      }
      process.exit(1);
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message, stack: error.stack });
    process.exit(1);
  }
};

const gracefulShutdown = (signal) => {
  logger.info(`${signal} received — shutting down gracefully...`);
  if (server) {
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 5000);
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT',  () => gracefulShutdown('SIGINT'));
process.on('SIGUSR2', () => gracefulShutdown('SIGUSR2'));

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection', { reason });
  process.exit(1);
});

startServer();
