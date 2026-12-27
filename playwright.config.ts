import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  webServer: {
    command: 'pnpm exec cf dev --mode e2e -- --host 127.0.0.1 --port 8791 --strictPort',
    url: 'http://127.0.0.1:8791/api/rooms',
  },
  use: {
    baseURL: 'http://127.0.0.1:8791',
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
  },
})
