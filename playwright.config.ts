import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:8791'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  webServer: {
    command: 'pnpm dev --mode e2e',
    url: baseURL + '/api/rooms',
  },
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
  },
})
