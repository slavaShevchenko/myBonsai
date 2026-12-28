import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:3197'

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: true,
  use: { baseURL, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    command: 'node --import ./tests/register.mjs .output/server/index.mjs',
    env: { NITRO_HOST: '127.0.0.1', NITRO_PORT: '3197' },
    url: baseURL + '/api/bonsais',
    reuseExistingServer: false,
  },
})
