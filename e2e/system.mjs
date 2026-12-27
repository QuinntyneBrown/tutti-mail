// `npm run test:system`: the whole product as it is released, on temporary data (docs/quality.md).
// Publishes self-contained release builds, gives each browser an empty server, and on macOS runs every
// program of ours in a sandbox that kills it if it tries to reach anything but this computer.
//
//   npm run test:system                      journeys in Chromium, WebKit and Firefox
//   npm run test:system -- --browser=webkit  one browser
//   npm run test:system -- load              50,000 messages, with timings
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const load = args.includes('load');
const browsers = args.find((a) => a.startsWith('--browser='))?.slice(10).split(',') ?? (load ? ['chromium'] : ['chromium', 'webkit', 'firefox']);
const rest = args.filter((a) => a !== 'load' && !a.startsWith('--browser='));
const env = { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', NG_CLI_ANALYTICS: 'false' };
const run = (command, args, options = {}) => {
  if (spawnSync(command, args, { cwd: root, stdio: 'inherit', env, ...options }).status !== 0) {
    console.error(`Failed: ${command} ${args.join(' ')}`);
    process.exit(1);
  }
};

// The release, as installer/build.ps1 makes it, but for this computer.
const release = path.join(root, 'dist', 'system');
const os = { darwin: 'osx', win32: 'win', linux: 'linux' }[process.platform];
if (!env.SYSTEM_REUSE) {
rmSync(release, { recursive: true, force: true });
const angular = createRequire(path.join(root, 'web', 'package.json')).resolve('@angular/cli/bin/ng.js');
run(process.execPath, [angular, 'build'], { cwd: path.join(root, 'web') });
for (const [project, folder] of [['server/src/TuttiMail.Server', 'app'], ['tools/src/TuttiMail.Cli', 'tools']])
  run('dotnet', ['publish', project, '--configuration', 'Release', '--runtime', `${os}-${process.arch}`, '--self-contained', 'true',
    '--nologo', '--output', path.join(release, folder)]);
cpSync(path.join(root, 'web/dist/browser'), path.join(release, 'app/wwwroot'), { recursive: true });
}

const playwright = require.resolve('@playwright/test/cli');
run(process.execPath, [playwright, 'install', ...browsers]);

const server = path.join(release, 'app', process.platform === 'win32' ? 'TuttiMail.Server.exe' : 'TuttiMail.Server');
let failed = false;
for (const browser of browsers) {
  const work = mkdtempSync(path.join(tmpdir(), 'tutti-mail-system-'));
  const data = path.join(work, 'data');
  // The first start makes the authority. Node trusts it through NODE_EXTRA_CA_CERTS, which it reads only as
  // it starts; nothing is added to the computer's trust store.
  const ca = path.join(data, 'certs', 'ca.crt');
  const first = spawn(server, [`--Data=${data}`, '--Listen=127.0.0.1', '--Port=0', '--SmtpPort=0', '--ComputerName=testbox'], { stdio: 'ignore' });
  for (let i = 0; !existsSync(ca) && i < 300; i++) await new Promise((done) => setTimeout(done, 100));
  first.kill('SIGKILL');
  await new Promise((done) => first.once('exit', done));
  if (!existsSync(ca)) throw new Error('The server made no certificate.');
  console.log(`\n=== System ${load ? 'load' : 'journeys'} in ${browser} ===`);
  const result = spawnSync(process.execPath, [playwright, 'test', '--config', 'system/playwright.config.ts', ...rest], {
    cwd: path.join(root, 'e2e'),
    stdio: 'inherit',
    env: { ...env, E2E_BROWSER: browser, E2E_LOAD: load ? '1' : '', SYSTEM_WORK: work, SYSTEM_RELEASE: release, NODE_EXTRA_CA_CERTS: ca },
  });
  failed ||= result.status !== 0;
  if (result.status === 0) rmSync(work, { recursive: true, force: true });
  else console.error(`The server's data and logs are in ${work}.`);
}
process.exit(failed ? 1 : 0);
