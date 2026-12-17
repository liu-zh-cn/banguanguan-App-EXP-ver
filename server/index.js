const fs = require('node:fs');
const path = require('node:path');

// Load optional root .env (Node 20.12+ provides process.loadEnvFile).
try {
  const envFile = path.resolve(__dirname, '..', '.env');
  if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envFile);
  }
} catch (_) {
  // Environment variables may still be provided by the shell/process manager.
}

const { createApp } = require('./app');

const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || '0.0.0.0';
const app = createApp();

app.server.listen(port, host, () => {
  console.log(`班管管 API 已启动：http://${host}:${port}`);
  console.log(`健康检查：http://127.0.0.1:${port}/api/health`);
});

function shutdown() {
  app.server.close(() => {
    app.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

