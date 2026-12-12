import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results/run4192',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 6500 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4192',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node --import tsx backend/src/server.ts',
    url: 'http://127.0.0.1:4192/api/health',
    reuseExistingServer: false,
  },
})
