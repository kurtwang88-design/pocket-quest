import { defineConfig, devices } from '@playwright/test';

// PQ_BASE=https://<owner>.github.io/pocket-quest/ npx playwright test  → test the live site instead.
const live = process.env.PQ_BASE;

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    ...devices['iPhone 13'],
    browserName: 'webkit',
    baseURL: live || 'http://localhost:8124/pocket-quest/',
  },
  webServer: live ? undefined : {
    command: 'node tools/serve.mjs',
    env: { PORT: '8124' },
    url: 'http://localhost:8124/pocket-quest/',
    reuseExistingServer: true,
  },
});
