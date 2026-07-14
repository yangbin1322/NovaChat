// PM2 process config for running NovaChat on a small (~1GB) server without Docker.
// Usage: pm2 start ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'novachat',
      // Standalone server produced by `next build` (+ postbuild asset copy).
      script: '.next/standalone/server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '400M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOSTNAME: '0.0.0.0',
        NEXT_TELEMETRY_DISABLED: '1',
        // Keep the runtime heap small.
        NODE_OPTIONS: '--max-old-space-size=384',
      },
    },
  ],
};
