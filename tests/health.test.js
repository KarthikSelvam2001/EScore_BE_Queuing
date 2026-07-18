const request = require('supertest');
const app = require('../app');

jest.mock('../src/config/database', () => jest.fn().mockResolvedValue(true));
jest.mock('../src/config/slack.config', () => ({
  verifySlackConnection: jest.fn().mockResolvedValue(true),
}));
jest.mock('../src/services/health.service', () => ({
  getFullHealthStatus: jest.fn().mockResolvedValue({
    status: 'healthy',
    database: 'connected',
  }),
}));

describe('GET /api/v1/health', () => {
  it('should return 200 with health status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('should return 404 for unknown route', async () => {
    const res = await request(app).get('/api/v1/unknown');
    expect(res.statusCode).toBe(404);
  });
});
