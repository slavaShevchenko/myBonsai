export default defineNuxtConfig({
  compatibilityDate: '2026-08-18',

  devtools: {
    enabled: true,
  },

  modules: [
    '@pinia/nuxt',
    '@nuxt/image',
    '@nuxtjs/sitemap',
    '@nuxtjs/robots',
    '@vercel/analytics',
    '@vercel/speed-insights',
    '@nuxt/eslint',
  ],

  components: [
    {
      path: '~/components',
      pathPrefix: false,
    },
  ],

  app: {
    head: {
      htmlAttrs: {
        lang: 'en',
      },
      titleTemplate: '%s | My Bonsai',
      meta: [
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1',
        },
        {
          name: 'description',
          content: 'Premium outdoor bonsai collection. Evergreen and deciduous specimens grown for Irish and European climates.',
        },
        {
          name: 'theme-color',
          content: '#ffffff',
        },
      ],
      link: [
        {
          rel: 'icon',
          type: 'image/svg+xml',
          href: '/favicon.svg',
        },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '32x32',
          href: '/favicon-32x32.png',
        },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '16x16',
          href: '/favicon-16x16.png',
        },
        {
          rel: 'apple-touch-icon',
          sizes: '180x180',
          href: '/apple-touch-icon.png',
        },
        {
          rel: 'manifest',
          href: '/site.webmanifest',
        },
      ],
    },
  },

  runtimeConfig: {
    contentfulSpace: '',
    contentfulAccessToken: '',
    contentfulPreviewAccessToken: '',
    contentfulEnvironment: 'master',
    public: {
      siteUrl: 'https://my-bonsai.eu',
    },
  },

  site: {
    url: 'https://my-bonsai.eu',
    name: 'My Bonsai',
  },

  // Миграции URL. Слаги вычисляются из title, а не хранятся, и у 7 пород заголовки в CMS
  // дублируются — таким деревьям нужен дискриминатор в URL: последние 4 символа sys.id
  // (makeUniqueSlug). Он принадлежит самой записи, поэтому не меняется ни при удалении
  // других деревьев, ни при добавлении новых.
  //
  // 22.11.2026. Порядок выдачи Contentful не был задан, и выбор «кто получает чистый slug»
  // зависел от него — на проде cedrus-LM2l и cedrus-g2Jj периодически менялись местами.
  // В server/utils/bonsai.ts появился order: ['sys.createdAt']: чистый slug теперь всегда
  // у самой старой записи группы. Из-за этого 4 суффиксных URL, которые на тот момент были
  // живы и проиндексированы, исчезли — их записи выиграли чистый slug. Ниже 301 на него.
  // Остальные 11 суффиксных URL остались на месте.
  //
  // Не удалять: эти адреса уже проиндексированы Google и могут быть в соцсетях.
  // Цель каждого правила обязана оставаться живой — при следующей миграции сверять по sys.id.
  routeRules: {
    '/bonsai/cedrus-LM2l': { redirect: { to: '/bonsai/cedrus', statusCode: 301 } },
    '/bonsai/taxus-baccata-6vq4': { redirect: { to: '/bonsai/taxus-baccata', statusCode: 301 } },
    '/bonsai/juniper-blue-alps-UZ5q': { redirect: { to: '/bonsai/juniper-blue-alps', statusCode: 301 } },
    '/bonsai/juniper-media-pfitzeriana-aurea-Ge0U': {
      redirect: { to: '/bonsai/juniper-media-pfitzeriana-aurea', statusCode: 301 },
    },
  },

  sitemap: {
    enabled: true,
    autoLastmod: false,
    sitemapName: 'main-sitemap.xml',
    sources: [
      '/api/__sitemap__/urls',
    ],
  },
})