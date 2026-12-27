// Picks a free loopback port, then runs Playwright, which starts and stops the server.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
const port = await freePort();
const smtpPort = await freePort();
// A new, empty data folder for each run, with its own certificate authority.
const data = mkdtempSync(path.join(tmpdir(), 'tutti-mail-e2e-'));
const playwright = createRequire(import.meta.url).resolve('@playwright/test/cli');
const run = (...args) =>
  spawnSync(process.execPath, [playwright, ...args], {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    env: { ...process.env, E2E_PORT: String(port), E2E_SMTP_PORT: String(smtpPort), E2E_DATA: data },
    stdio: 'inherit',
  }).status ?? 1;

// Downloads the browser the first time; otherwise returns at once.
const status = run('install', process.env.E2E_BROWSER || 'chromium') || run('test', ...process.argv.slice(2));
rmSync(data, { recursive: true, force: true });
process.exit(status);
