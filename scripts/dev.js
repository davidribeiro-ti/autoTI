import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function run(name, args, color) {
  const child = spawn(npmCmd, args, {
    cwd: rootDir,
    stdio: 'pipe',
    shell: isWin,
  });

  child.stdout.on('data', (data) => {
    process.stdout.write(`${color}[${name}]\x1b[0m ${data}`);
  });
  child.stderr.on('data', (data) => {
    process.stderr.write(`${color}[${name}]\x1b[0m ${data}`);
  });
  child.on('exit', (code) => {
    console.log(`${color}[${name}]\x1b[0m exited with code ${code}`);
  });
  return child;
}

console.log('Iniciando autoTI (Backend :3001 + Frontend :5173)...');
const backend = run('backend', ['--prefix', 'backend', 'run', 'dev'], '\x1b[36m');
const frontend = run('frontend', ['--prefix', 'frontend', 'run', 'dev'], '\x1b[35m');

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
