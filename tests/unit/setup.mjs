import { vi } from 'vitest'
import * as vue from 'vue'
import { site } from '../cms.mjs'

for (const name of ['computed', 'ref', 'watch', 'onMounted', 'onUnmounted', 'onBeforeUnmount', 'nextTick', 'unref', 'toValue']) {
  vi.stubGlobal(name, vue[name])
}
vi.stubGlobal('useRuntimeConfig', () => ({ public: { siteUrl: site } }))
vi.stubGlobal('defineCachedFunction', fn => fn)
vi.stubGlobal('defineNuxtPlugin', fn => fn)
