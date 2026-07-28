const mongoose = require('mongoose');
const logger = require('../utils/logger');

class HealthService {
  async checkDatabase() {
    try {
      if (mongoose.connection.readyState === 1) {
        await mongoose.connection.db.admin().ping();
        return { status: 'connected', message: 'MongoDB is healthy' };
      }
      return { status: 'disconnected', message: 'MongoDB not connected' };
    } catch (error) {
      logger.error(`Database health check failed: ${error.message}`);
      return { status: 'error', message: error.message };
    }
  }

  async getFullHealthStatus() {
    const dbHealth = await this.checkDatabase();

    return {
      status: dbHealth.status === 'connected' ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      services: {
        database: dbHealth,
      },
    };
  }
}

module.exports = new HealthService();
