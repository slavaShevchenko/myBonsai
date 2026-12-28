import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    ignores: ['.output/**', '.nuxt/**', 'dist/**', 'node_modules/**', 'public/**', 'coverage/**', 'playwright-report/**', 'test-results/**'],
  },
  {
    rules: {
      // Одиночные имена (Header, Footer, Loading) — конвенция проекта: компоненты
      // автоимпортятся с pathPrefix: false, поэтому уникальность имён уже обеспечена.
      'vue/multi-word-component-names': 'off',

      // Правило из набора vue2-essential. Vue 3 разрешает несколько корневых узлов,
      // layouts/default.vue этим пользуется (контент + оверлей лоадера).
      'vue/no-multiple-template-root': 'off',

      // any остаётся на границе с Contentful: SDK отдаёт слабо типизированные
      // includes/fields, а полный перенос на generics — отдельная задача.
      // Понижено до warning, чтобы долг был виден, но lint оставался проходимым.
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
)
