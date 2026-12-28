import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '~': fileURLToPath(new URL('./app', import.meta.url)),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.mjs'],
    setupFiles: ['tests/unit/setup.mjs'],
    coverage: {
      provider: 'v8',
      thresholds: { lines: 99, statements: 98, functions: 98, branches: 92 },
      include: ['shared/{utils,data}/**/*.ts', 'server/**/*.ts', 'app/{composables,plugins,stores}/**/*.ts', 'app/**/*.vue'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
})
