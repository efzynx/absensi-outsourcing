/**
 * Konfigurasi PM2 untuk Presensi OS.
 *
 *   npm ci && npm run build
 *   pm2 start ecosystem.config.cjs
 *
 * Satu instance saja: SQLite hanya mengizinkan satu penulis pada satu waktu.
 */
module.exports = {
  apps: [
    {
      name: 'presensi-os',
      script: 'server/index.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      wait_ready: true,
      listen_timeout: 10000,
      kill_timeout: 8000,
      restart_delay: 2000,
      max_restarts: 10,
      min_uptime: '10s',
      max_memory_restart: '300M',
      time: true,
      merge_logs: true,
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
        NODE_OPTIONS: '--disable-warning=ExperimentalWarning',
      },
    },
  ],
};