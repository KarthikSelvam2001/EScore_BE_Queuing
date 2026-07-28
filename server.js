const app = require('./app');
const config = require('./src/config/env.config');
const connectDB = require('./src/config/database');
const logger = require('./src/utils/logger');
const runSeed = require('./src/seeders/index');
const fs = require('fs');
const path = require('path');

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
  logger.info('Logs directory created');
}

let server;

const startServer = async () => {
  try {
    logger.info('Connecting to MongoDB...');
    await connectDB();

    logger.info('Running seeder...');
    await runSeed();

    server = app.listen(config.PORT, () => {
      logger.info('='.repeat(50));
      logger.info('E-Score API Started Successfully');
      logger.info('='.repeat(50));
      logger.info(`Environment : ${config.NODE_ENV}`);
      logger.info(`Port        : ${config.PORT}`);
      logger.info(`API Version : ${config.API_VERSION}`);
      logger.info(`Base URL    : http://localhost:${config.PORT}/api/${config.API_VERSION}`);
      logger.info(`Swagger     : http://localhost:${config.PORT}/api-docs`);
      logger.info('='.repeat(50));
      logger.info('Available Endpoints:');
      logger.info(`  GET    /api/${config.API_VERSION}/health`);
      logger.info(`  POST   /api/${config.API_VERSION}/auth/register`);
      logger.info(`  POST   /api/${config.API_VERSION}/auth/login`);
      logger.info(`  GET    /api/${config.API_VERSION}/permissions`);
      logger.info(`  GET    /api/${config.API_VERSION}/roles`);
      logger.info(`  GET    /api/${config.API_VERSION}/organizations`);
      logger.info('='.repeat(50));
    });

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        logger.error(`Port ${config.PORT} is already in use`);
        process.exit(1);
      } else {
        logger.error('Server error', { error: error.message });
        process.exit(1);
      }
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message, stack: error.stack });
    process.exit(1);
  }
};

const gracefulShutdown = (signal) => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(() => {
      logger.info('Server closed. Process terminating...');
      process.exit(0);
    });
    setTimeout(() => {
      logger.error('Forcefully shutting down after timeout');
      process.exit(1);
    }, 5000);
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGUSR2', () => gracefulShutdown('SIGUSR2'));

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', { reason, promise });
  process.exit(1);
});

startServer();
