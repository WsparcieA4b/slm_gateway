// pm2 process file for llm-gateway.
//   pm2 start ecosystem.config.cjs          # start
//   pm2 reload ecosystem.config.cjs         # apply changes / restart gracefully
//   pm2 save && pm2 startup                 # survive reboots (run the printed sudo command)
//
// .cjs because package.json has "type": "module" and pm2 loads this file with require().

module.exports = {
  apps: [
    {
      name: 'slm-gateway',
      cwd: __dirname,
      script: 'app.js',
      // Same as `npm start`: load .env natively (no dotenv, no npm wrapper process in between).
      node_args: '--env-file-if-exists=.env',
      // Single fork-mode process on purpose:
      //  - the rate limiter is in-memory, so cluster mode would multiply every key's limit by N;
      //  - the gateway only proxies/streams I/O, the bottleneck is inference on vllm-mlx, not Node.
      exec_mode: 'fork',
      instances: 1,
      env: {
        // also drops the duplicate dev Console transport in src/logger.js
        NODE_ENV: 'production',
      },

      // Graceful shutdown: server.js handles SIGINT/SIGTERM and waits up to SHUTDOWN_TIMEOUT_MS
      // (default 30 s) for in-flight (possibly long streaming) requests. Give it a bit more before SIGKILL.
      kill_timeout: 35_000,

      // Restart policy: back off on crash loops instead of hammering Postgres/upstreams.
      autorestart: true,
      exp_backoff_restart_delay: 200,
      min_uptime: '10s',
      max_restarts: 20,
      max_memory_restart: '10G',
      watch: false,

      // stdout/stderr captured by pm2; winston additionally writes logs/combined.log itself.
      out_file: 'logs/slm_gateway.log',
      error_file: 'logs/slm_gateway.err',
      log_date_format: 'YYYY-MM-DD HH:mm:ss.SSS',
      merge_logs: true,
    },
  ],
};
