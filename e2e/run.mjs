// Picks a free loopback port, then runs Playwright, which starts and stops the server.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const port = await new Promise((resolve) => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});
const playwright = createRequire(import.meta.url).resolve('@playwright/test/cli');
const run = (...args) =>
  spawnSync(process.execPath, [playwright, ...args], {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    env: { ...process.env, E2E_PORT: String(port) },
    stdio: 'inherit',
  }).status ?? 1;

// Downloads the browser the first time; otherwise returns at once.
process.exit(run('install', 'chromium') || run('test', ...process.argv.slice(2)));
