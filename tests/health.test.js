const request = require('supertest');
const app = require('../app');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));
jest.mock('../src/services/health.service', () => ({
  getFullHealthStatus: jest.fn().mockResolvedValue({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      database: { status: 'connected', message: 'MongoDB is healthy' },
    },
  }),
}));

describe('Health', () => {
  describe('GET /api/v1/health', () => {
    it('should return 200 with healthy status', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('healthy');
      expect(res.body.data.services.database.status).toBe('connected');
    });

    it('should return 404 for unknown route', async () => {
      const res = await request(app).get('/api/v1/unknown');
      expect(res.statusCode).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});
