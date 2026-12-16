import { useLoaderStore } from '~/stores/loader'

// Скрывать оверлей по router.afterEach нельзя: он срабатывает, когда маршрут подтверждён,
// но async setup новой страницы (await useFetch) ещё не завершился, а Suspense до конца
// резолва держит на экране СТАРУЮ страницу. Получалось: лоадер исчезал, старая страница
// возвращалась, и только потом приходила новая. page:loading:end Nuxt вызывает из onResolve
// того же Suspense — то есть уже после рендера новой страницы (на этом же хуке работает
// штатный useLoadingIndicator).
const SHOW_DELAY = 200
const HIDE_DELAY = 200

export default defineNuxtPlugin((nuxtApp) => {
  const loaderStore = useLoaderStore()
  const router = useRouter()

  // Один таймер на все переходы: иначе ранее запланированное скрытие могло бы снять оверлей
  // посреди следующей навигации.
  let hideTimer: ReturnType<typeof setTimeout> | undefined

  const show = () => {
    clearTimeout(hideTimer)
    loaderStore.setLoader(true)
  }

  const hide = () => {
    clearTimeout(hideTimer)
    hideTimer = setTimeout(() => loaderStore.setLoader(false), HIDE_DELAY)
  }

  router.beforeEach(async () => {
    show()
    await new Promise((resolve) => setTimeout(resolve, SHOW_DELAY))
  })

  nuxtApp.hook('page:loading:end', hide)
  // Страница, бросившая createError (404/500), до onResolve Suspense не доходит —
  // без этих хуков оверлей навсегда остался бы висеть поверх error.vue.
  nuxtApp.hook('vue:error', hide)
  nuxtApp.hook('app:error', hide)

  // Первый экран: SSR-HTML уже в DOM, ждать рендера нечего, поэтому на гидратации
  // скрываем по старому сигналу. Для последующих переходов afterEach не используется.
  router.afterEach(() => {
    if (nuxtApp.isHydrating) hide()
  })
})
