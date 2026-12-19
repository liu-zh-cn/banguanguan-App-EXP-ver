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
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const children = [];

function run(label, command, args) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: false,
    env: process.env,
  });
  child.on('exit', (code) => {
    if (code && code !== 0) console.error(`${label} 退出，状态码 ${code}`);
  });
  children.push(child);
  return child;
}

run('API 服务', process.execPath, ['server/index.js']);

const expoCli = path.join(root, 'node_modules', 'expo', 'bin', 'cli');
if (fs.existsSync(expoCli)) {
  run('Expo', process.execPath, [expoCli, 'start']);
} else {
  run('Expo', process.platform === 'win32' ? 'npx.cmd' : 'npx', ['expo', 'start']);
}

function shutdown() {
  children.forEach((child) => {
    if (!child.killed) child.kill();
  });
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

