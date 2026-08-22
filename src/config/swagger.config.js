const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'EScore API',
      version: '1.0.0',
    },
    servers: [
      {
        url: 'http://localhost:3000/api/v1',
        description: 'Development server',
      },
      {
        url: 'https://escore-be.onrender.com/api/v1',
        description: 'Render server',
      },
      {
        url: 'https://api.escoreapi.tech/api/v1',
        description: 'Production server',
      },
    ],
    tags: [
      { name: 'Health',       description: 'Server health check' },
      { name: 'Auth',         description: 'Authentication — register, login, OTP, password management' },
      { name: 'Shops',        description: 'Shop management' },
      { name: 'Users',        description: 'User management' },
      { name: 'Lends',        description: 'Lend record management' },
      { name: 'Credit Score', description: 'Customer credit score via OTP' },
      { name: 'Roles',        description: 'Role management' },
      { name: 'Permissions',  description: 'Permission management' },
      { name: 'Audit Logs',   description: 'System audit trail — SUPER_ADMIN only' },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter your access token from /auth/login',
        },
      },
    },
    security: [],
  },
  apis: ['./src/routes/*.js'],
};

module.exports = swaggerJsdoc(options);
