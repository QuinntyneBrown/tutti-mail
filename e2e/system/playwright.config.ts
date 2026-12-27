import { defineConfig, devices } from '@playwright/test';

if (!process.env['SYSTEM_RELEASE']) throw new Error('Run the system tests with: npm run test:system');
const browser = process.env['E2E_BROWSER'] as 'chromium' | 'webkit' | 'firefox';

export default defineConfig({
  testDir: './tests',
  testMatch: process.env['E2E_LOAD'] ? /load\.spec\.ts/ : /journeys\.spec\.ts/,
  outputDir: '../test-results/system',
  workers: 1,
  timeout: process.env['E2E_LOAD'] ? 3_600_000 : 90_000,
  // The journeys build on each other: one household, one server.
  use: {
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    launchOptions: browser === 'chromium' ? { args: ['--ignore-certificate-errors'] } : {},
  },
  projects: [{ name: browser, use: { chromium: devices['Desktop Chrome'], webkit: devices['Desktop Safari'], firefox: devices['Desktop Firefox'] }[browser] }],
});
