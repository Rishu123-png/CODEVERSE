import { defineConfig } from '@playwright/test';

// Optional external executable for restricted development environments.
// Standard local/CI runs use Playwright's pinned Chromium.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const software = process.env.PLAYWRIGHT_SOFTWARE_RENDERING === '1';

export default defineConfig({
  testDir: './tests',
  timeout: 180_000,
  expect: { timeout: 120_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    browserName: 'chromium',
    baseURL: 'http://localhost:5173',
    viewport: { width: 1440, height: 900 },
    screenshot: process.env.CAPTURE_DEBUG === '1' ? 'only-on-failure' : 'off',
    trace: process.env.CAPTURE_DEBUG === '1' ? 'retain-on-failure' : 'off',
    launchOptions: {
      executablePath,
      args: software
        ? [
            '--no-sandbox',
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
          ]
        : [],
    },
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
});
