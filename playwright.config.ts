import { defineConfig } from '@playwright/test'

const host = '127.0.0.1'
const port = 8791
const baseURL = `http://${host}:${port}`

export default defineConfig({
  testDir: 'e2e',
  workers: 2,
  webServer: {
    // Vite+ locks the development mode even when the servers use different ports.
    command: `pnpm dev --host ${host} --port ${port} --strictPort --bypass-lock`,
    url: baseURL + '/api/rooms',
  },
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--enable-gpu'] },
    screenshot: 'only-on-failure',
  },
})
