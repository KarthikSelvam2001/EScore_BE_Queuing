module.exports = {
  apps: [
    {
      name: 'escore-be',
      script: 'server.js',
      instances: 1,              // Use 'max' for cluster mode across all CPU cores
      exec_mode: 'fork',         // Switch to 'cluster' if using multiple instances
      watch: false,              // Disable watch in production (CI/CD handles restarts)
      max_memory_restart: '512M',

      // Environment - production values injected via .env on the server
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
      },

      // Logging
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      out_file: './logs/pm2-out.log',
      error_file: './logs/pm2-error.log',
      merge_logs: true,

      // Graceful shutdown (aligns with server.js SIGTERM handler)
      kill_timeout: 5000,
      wait_ready: false,
      listen_timeout: 10000,

      // Auto-restart settings
      autorestart: true,
      max_restarts: 10,
      restart_delay: 4000,
      min_uptime: '10s',
    },
  ],
};
