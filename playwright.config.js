import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    ...devices['iPhone 13'],
    browserName: 'webkit',
    baseURL: 'http://localhost:8124/pocket-quest/',
  },
  webServer: {
    command: 'node tools/serve.mjs',
    env: { PORT: '8124' },
    url: 'http://localhost:8124/pocket-quest/',
    reuseExistingServer: true,
  },
});
