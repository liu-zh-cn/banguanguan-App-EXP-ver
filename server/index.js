// Copyright (C) 2026 刘睦辰
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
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

