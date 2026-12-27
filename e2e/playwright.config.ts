import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = process.env['E2E_PORT'] ?? '5187';
const smtpPort = process.env['E2E_SMTP_PORT'] ?? '5188';
const data = process.env['E2E_DATA'];
if (!data) throw new Error('Run the browser tests with: npm test');
const url = `https://localhost:${port}`;

export default defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env['CI'],
  // The server's own authority is not in this computer's trust store, and tests never add it.
  use: { baseURL: url, trace: 'retain-on-failure', ignoreHTTPSErrors: true },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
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
