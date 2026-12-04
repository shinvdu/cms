// PM2（SQLite 必须单实例，禁止 cluster）
module.exports = {
  apps: [
    {
      name: 'cms-api',
      script: 'server/src/server.js',
      cwd: __dirname + '/..',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 20,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        SERVE_WEB: '1',
      },
      out_file: './logs/cms-api.out.log',
      error_file: './logs/cms-api.err.log',
      merge_logs: true,
      time: true,
    },
  ],
};