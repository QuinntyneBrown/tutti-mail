import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = process.env['E2E_PORT'] ?? '5187';
const smtpPort = process.env['E2E_SMTP_PORT'] ?? '5188';
const data = process.env['E2E_DATA'];
if (!data) throw new Error('Run the browser tests with: npm test');
const url = `https://localhost:${port}`;
// Chromium by default; `E2E_BROWSER=webkit` or `firefox` runs the same journeys there.
const browser = process.env['E2E_BROWSER'] || 'chromium';
const device = { chromium: devices['Desktop Chrome'], webkit: devices['Desktop Safari'], firefox: devices['Desktop Firefox'] }[browser];
if (!device) throw new Error(`E2E_BROWSER must be chromium, webkit or firefox, not ${browser}`);

export default defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env['CI'],
  // One server for the run: the first journey sets it up, then each test makes its own household member.
  workers: 1,
  timeout: 45_000,
  // The server's own authority is not in this computer's trust store, and tests never add it. The flag lets
  // the service worker register as it would on a computer that trusts the authority.
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
    ignoreHTTPSErrors: true,
    launchOptions: browser === 'chromium' ? { args: ['--ignore-certificate-errors'] } : {},
  },
  projects: [
    { name: 'setup', testMatch: /walking-path\.spec\.ts/, use: device },
    { name: browser, testIgnore: /walking-path\.spec\.ts/, dependencies: ['setup'], use: device },
  ],
  // The release build of the server and the web app: `npm test` builds both first.
  webServer: {
    command:
      `dotnet server/src/TuttiMail.Server/bin/Release/net10.0/TuttiMail.Server.dll --Listen=127.0.0.1 ` +
      `--Port=${port} --SmtpPort=${smtpPort} --Data="${data}" --ComputerName=testbox --webroot=web/dist/browser`,
    cwd: root,
    url: `${url}/api/v1/health`,
    reuseExistingServer: false,
    ignoreHTTPSErrors: true,
  },
});
