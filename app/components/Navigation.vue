<template>
  <Transition name="fade">
    <div v-if="isOpen" class="navigation__backdrop" aria-hidden="true" @click="close()" />
  </Transition>

  <!-- isMobile выставляется в onMounted, поэтому в SSR кнопки нет и гидрация не расходится -->
  <button
    v-if="isMobile"
    ref="toggleRef"
    type="button"
    class="menu-toggle"
    :class="{ 'menu-toggle--open': isOpen }"
    :aria-expanded="isOpen"
    aria-controls="site-menu"
    :aria-label="isOpen ? 'Close menu' : 'Open menu'"
    @click="toggle"
  >
    <span class="menu-toggle__lines" aria-hidden="true">
      <span class="menu-toggle__line" />
      <span class="menu-toggle__line" />
      <span class="menu-toggle__line" />
    </span>
  </button>

  <!-- Один и тот же nav: строка на десктопе и выезжающая панель на мобильном -->
  <nav
    id="site-menu"
    ref="panelRef"
    class="navigation"
    :class="{ 'navigation--open': isOpen }"
    aria-label="Main"
  >
    <div class="navigation__icon">
      <NavigationIcon :size="48" />
    </div>
    <div v-for="link in links" :key="link.to" class="navigation__item">
      <NuxtLink :to="link.to" :class="{ 'router-link-active': isActive(link) }" @click="close(false)">
        {{ link.label }}
      </NuxtLink>
    </div>
    <div class="navigation__icon">
      <NavigationIcon :size="48" />
    </div>
  </nav>
</template>

<script setup lang="ts">
interface NavLink {
  label: string
  to: string
  prefix?: boolean
}

const links: NavLink[] = [
  { label: 'Home', to: '/' },
  { label: 'Bonsai', to: '/bonsai', prefix: true },
  { label: 'Articles', to: '/articles', prefix: true },
  { label: 'Services', to: '/services' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Contacts', to: '/contacts' },
]

const route = useRoute()

// NuxtLink сам подсвечивает только точное совпадение записи маршрута: у /bonsai/[slug]
// и /articles/[slug] она другая, поэтому активный пункт считаем вручную.
const isActive = (link: NavLink) =>
  link.prefix
    ? route.path === link.to || route.path.startsWith(`${link.to}/`)
    : route.path === link.to

const MOBILE_QUERY = '(max-width: 767px)'

const isMobile = ref(false)
const isOpen = ref(false)
const toggleRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)

const close = (restoreFocus = true) => {
  if (!isOpen.value) return
  isOpen.value = false
  // После клика по ссылке фокус остаётся на ней: уводить его на бургер при навигации нельзя.
  if (restoreFocus) toggleRef.value?.focus()
}

const toggle = () => {
  if (isOpen.value) close()
  else isOpen.value = true
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    close()
    return
  }
  if (event.key !== 'Tab') return

  // Цикл фокуса: бургер и ссылки панели, всё остальное при открытой панели недоступно.
  const inPanel = Array.from(panelRef.value?.querySelectorAll<HTMLElement>('a[href]') ?? [])
  const first = toggleRef.value
  const last = inPanel[inPanel.length - 1]
  if (!first || !last) return

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

watch(isOpen, (value) => {
  document.body.style.overflow = value ? 'hidden' : ''

  if (!value) {
    document.removeEventListener('keydown', onKeydown)
    return
  }

  document.addEventListener('keydown', onKeydown)
  nextTick(() => {
    panelRef.value?.querySelector<HTMLElement>('a[href]')?.focus()
  })
})

// Назад/вперёд в браузере: панель закрывается без возврата фокуса на бургер.
watch(() => route.fullPath, () => {
  isOpen.value = false
})

let mediaQuery: MediaQueryList | null = null

const onMediaChange = (event: MediaQueryListEvent) => {
  isMobile.value = event.matches
  // Ушли на десктоп с открытой панелью — иначе body остался бы со скрытым скроллом.
  if (!event.matches) isOpen.value = false
}

onMounted(() => {
  mediaQuery = window.matchMedia(MOBILE_QUERY)
  isMobile.value = mediaQuery.matches
  mediaQuery.addEventListener('change', onMediaChange)
})

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener('change', onMediaChange)
  document.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<style scoped>
.navigation {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  margin-top: -24px;
  padding-bottom: 16px;
  position: relative;
  z-index: 5;
}
.navigation:after {
  content: "";
  width: 100%;
  height: 2px;
  background-color: var(--accent-color);
  position: absolute;
  left: 0;
  bottom: 0;
}
.navigation__item {
  font-weight: 500;
  font-size: 16px;
  text-transform: uppercase;
  position: relative;
}
.navigation__item:after {
  content: "";
  width: 0%;
  height: 1px;
  background-color: var(--accent-color);
  position: absolute;
  left: 0;
  bottom: -2px;
  transition: width 0.3s;
}
.navigation__item:hover:after,
.navigation__item:has(.router-link-active):after {
  width: 100%;
}
.navigation__item a {
  text-decoration: none;
  color: #444444;
  position: relative;
  z-index: 2;
  transition: color 0.3s ease;
}
.navigation__item:hover a,
.navigation__item:has(.router-link-active) a {
  color: var(--accent-color);
}

.menu-toggle {
  display: none;
}

@media (max-width: 1199px) {
  .navigation {
    flex-wrap: wrap;
    margin-top: -8px;
    padding-bottom: 8px;
  }
}

@media (max-width: 767px) {
  .navigation {
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 4px;
    width: min(320px, 85dvw);
    height: 100dvh;
    margin: 0;
    padding: 88px 24px 24px;
    position: fixed;
    top: 0;
    right: 0;
    z-index: 950;
    background: var(--white-color, #fff);
    box-shadow: -4px 0 24px rgba(0, 0, 0, 0.15);
    overflow-y: auto;
    transform: translateX(100%);
    visibility: hidden;
    transition:
      transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
      visibility 0s linear 0.3s;
  }
  .navigation--open {
    transform: translateX(0);
    visibility: visible;
    transition:
      transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
      visibility 0s;
  }
  /* Фирменная красная линия на мобильном становится левой кромкой панели */
  .navigation:after {
    width: 2px;
    height: 100%;
    top: 0;
    bottom: auto;
  }
  .navigation__icon:first-child {
    opacity: 0.2;
    margin-bottom: 12px;
  }
  .navigation__icon:last-child {
    position: absolute;
    right: 16px;
    bottom: 16px;
    opacity: 0.08;
    pointer-events: none;
  }
  .navigation__item {
    font-size: 18px;
  }
  .navigation__item a {
    display: inline-block;
    padding: 10px 0;
  }
  /* Компенсация вертикального паддинга ссылки: линия остаётся под текстом */
  .navigation__item:after {
    bottom: 8px;
  }

  .menu-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    padding: 0;
    position: fixed;
    top: 16px;
    right: 16px;
    z-index: 960;
    background: var(--white-color, #fff);
    border: none;
    border-radius: var(--border-radius-16, 16px);
    box-shadow: 0 2px 10px var(--shadow-light, rgba(0, 0, 0, 0.1));
    cursor: pointer;
  }
  .menu-toggle:focus-visible {
    outline: 2px solid var(--accent-color, #BC002D);
    outline-offset: 2px;
  }
  .menu-toggle__lines {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 5px;
    width: 22px;
    height: 22px;
  }
  .menu-toggle__line {
    display: block;
    width: 100%;
    height: 2px;
    border-radius: 2px;
    background: var(--accent-color, #BC002D);
    transition:
      transform 0.3s ease,
      opacity 0.2s ease;
  }
  .menu-toggle--open .menu-toggle__line:nth-child(1) {
    transform: translateY(7px) rotate(45deg);
  }
  .menu-toggle--open .menu-toggle__line:nth-child(2) {
    opacity: 0;
  }
  .menu-toggle--open .menu-toggle__line:nth-child(3) {
    transform: translateY(-7px) rotate(-45deg);
  }

  .navigation__backdrop {
    position: fixed;
    inset: 0;
    z-index: 900;
    background: var(--popup-bg, rgba(0, 0, 0, 0.8));
  }
}
</style>
