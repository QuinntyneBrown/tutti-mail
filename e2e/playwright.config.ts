import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = process.env['E2E_PORT'] ?? '5187';
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env['CI'],
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  // The release build of the server and the web app: `npm test` builds both first.
  webServer: {
    command: `dotnet server/src/TuttiMail.Server/bin/Release/net10.0/TuttiMail.Server.dll --Port=${port} --webroot=web/dist/browser`,
    cwd: root,
    url: `${url}/api/v1/health`,
    reuseExistingServer: false,
  },
});
