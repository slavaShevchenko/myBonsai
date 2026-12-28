import { registerHooks } from 'node:module'
import { site } from './cms.mjs'

// Подмена только внутри тестового процесса. В сборку Nuxt фикстуры не входят.
process.env.NUXT_PUBLIC_SITE_URL = site
process.env.NUXT_CONTENTFUL_SPACE = 'fixture'
process.env.NUXT_CONTENTFUL_ACCESS_TOKEN = 'fixture'
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'contentful') {
      return { url: new URL('./cms.mjs', import.meta.url).href, shortCircuit: true }
    }
    return next(specifier, context)
  },
})
