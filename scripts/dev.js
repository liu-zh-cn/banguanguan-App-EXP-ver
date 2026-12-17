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

