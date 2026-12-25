import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const DEV_PORT = 4174;
export const DEV_URL = `http://127.0.0.1:${DEV_PORT}`;
/** Same port as `preview:trial` in apps/game/package.json. */
export const TRIAL_URL = 'http://127.0.0.1:4180';

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  forbidOnly: true,
  // A retry would hide flaky behaviour, so failures surface on the first run.
  retries: 0,
  // Together the tests take about 45 minutes, mostly waiting for effects. GitHub stops after 35
  // and would use two workers, with the longest file (11 minutes) in only one of them.
  fullyParallel: true,
  ...(process.env.CI ? { workers: 3 } : {}),
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'vi-VN',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Tests run against the shipped bundle by default.
      command: `npm run build:web && npm run preview --workspace @mkt/game -- --port ${PORT} --strictPort`,
      url: `http://127.0.0.1:${PORT}`,
      reuseExistingServer: false,
    },
    {
      // Only the dev build makes StrictMode mount every component twice. The
      // device mode adds the measurements panel, which the shipped bundle lacks.
      command: `npm run dev -- -- --mode device --port ${DEV_PORT} --strictPort`,
      url: DEV_URL,
      reuseExistingServer: false,
    },
    {
      // The build for play trials (T12), which records and is never shipped.
      command: 'npm run trial',
      url: TRIAL_URL,
      reuseExistingServer: false,
    },
  ],
});
