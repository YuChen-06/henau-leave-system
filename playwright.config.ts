import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const bundledChrome = '/usr/bin/google-chrome-stable'
const executablePath = process.env.PLAYWRIGHT_CHROME_PATH || (existsSync(bundledChrome) ? bundledChrome : undefined)

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1440, height: 960 },
    actionTimeout: 10_000,
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'npm run preview -- --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 30_000,
  },
})
