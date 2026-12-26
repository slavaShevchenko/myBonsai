<template>
  <section v-if="actions.length" class="bonsai-contacts" aria-labelledby="bonsai-contacts-title">
    <h2 id="bonsai-contacts-title" class="bonsai-contacts__title">
      {{ headingText }}
    </h2>
    <p class="bonsai-contacts__text">
      {{ introText }}
    </p>

    <ul class="bonsai-contacts__list">
      <li v-for="action in actions" :key="action.id">
        <a
          class="bonsai-contacts__link"
          :href="action.href"
          :target="action.isExternal ? '_blank' : undefined"
          :rel="action.isExternal ? 'noopener' : undefined"
        >
          <ContactIcon :channel="action.channel" :size="28" />
          <span class="bonsai-contacts__label">{{ action.label }}</span>
          <span class="bonsai-contacts__value">{{ action.value }}</span>
        </a>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { NormalizedContact } from '#shared/types/contentful'
import type { ContactChannel } from '#shared/utils/contact-link'
import { contactChannel, contactHandle, contactHref, contactPhone } from '#shared/utils/contact-link'

const props = defineProps<{
  contacts: NormalizedContact[]
  title: string
  url: string
  sold?: boolean
  // Тексты по умолчанию — про конкретное дерево. Страница, где блок стоит не в карточке
  // (услуги), переопределяет их своими строками: логика каналов и префилла остаётся здесь.
  heading?: string
  intro?: string
  message?: string
  subject?: string
}>()

// Порядок каналов задаём мы, а не записи в CMS: звонок и WhatsApp закрывают вопрос
// быстрее почты, поэтому идут первыми. Sort стабилен — каналы одного приоритета
// остаются в порядке CMS.
const CHANNEL_ORDER: ContactChannel[] = [
  'phone',
  'whatsapp',
  'email',
  'instagram',
  'facebook',
  'link',
  'text',
]

const LABELS: Record<ContactChannel, string> = {
  phone: 'Call us',
  whatsapp: 'WhatsApp',
  email: 'Email us',
  instagram: 'Instagram',
  facebook: 'Facebook',
  link: 'Website',
  text: 'Contact',
}

const headingText = computed(
  () => props.heading ?? (props.sold ? 'This bonsai is sold' : 'Interested in this bonsai?')
)

const introText = computed(
  () =>
    props.intro
    ?? (props.sold
      ? 'Looking for something similar? Tell us the style, size and budget you have in mind — we will help you find the right tree.'
      : 'Ask us anything about this tree — availability, delivery across Ireland and Europe, or aftercare. Pick the channel that suits you:')
)

// Предзаполненное сообщение убирает первый шаг: в мессенджере и в письме уже есть
// название дерева и ссылка на него, посетителю остаётся нажать «отправить».
const messageText = computed(
  () =>
    props.message
    ?? (props.sold
      ? `Hello! I saw that the bonsai "${props.title}" is sold. Could you help me find a similar one? ${props.url}`
      : `Hello! I am interested in the bonsai "${props.title}". Is it still available? ${props.url}`)
)

const subjectText = computed(
  () =>
    props.subject
    ?? (props.sold ? `Looking for a bonsai similar to ${props.title}` : `Enquiry about ${props.title}`)
)

interface ContactAction {
  id: string
  channel: ContactChannel
  label: string
  value: string
  href: string
  isExternal: boolean
}

function actionHref(channel: ContactChannel, href: string): string {
  if (channel === 'whatsapp') {
    return `${href}?text=${encodeURIComponent(messageText.value)}`
  }
  if (channel === 'email') {
    const query = `subject=${encodeURIComponent(subjectText.value)}&body=${encodeURIComponent(messageText.value)}`
    return `${href}?${query}`
  }
  return href
}

function actionValue(channel: ContactChannel, content: string): string {
  if (channel === 'phone') return contactPhone(content)
  if (channel === 'instagram' || channel === 'facebook') return `@${contactHandle(channel, content)}`
  return content.trim()
}

const actions = computed<ContactAction[]>(() => {
  const list: ContactAction[] = []

  for (const contact of props.contacts) {
    const channel = contactChannel(contact.type, contact.content)
    const href = contactHref(contact.type, contact.content)
    if (!href) continue

    list.push({
      id: contact.id,
      channel,
      label: LABELS[channel],
      value: actionValue(channel, contact.content),
      href: actionHref(channel, href),
      isExternal: href.startsWith('http://') || href.startsWith('https://'),
    })
  }

  return list.sort(
    (a, b) => CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel)
  )
})
</script>

<style scoped>
.bonsai-contacts {
  margin-top: 24px;
  padding: 24px;
  background: var(--white-color, #fff);
  border-radius: var(--border-radius-16, 16px);
  box-shadow: 0 2px 10px var(--shadow-light, rgba(0, 0, 0, 0.1));
  text-align: center;
}

.bonsai-contacts__title {
  margin: 0 0 8px;
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--primary-color, #111813);
}

.bonsai-contacts__text {
  max-width: 640px;
  margin: 0 auto 24px;
  font-size: 16px;
  line-height: 1.4;
  color: var(--text-muted, #666);
}

.bonsai-contacts__list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bonsai-contacts__link {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  height: 100%;
  padding: 16px 12px;
  border: 1px solid #eee;
  border-radius: var(--border-radius-8, 8px);
  color: var(--primary-color, #111813);
  text-decoration: none;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.bonsai-contacts__link:hover {
  transform: translateY(-4px);
  border-color: var(--accent-color, #BC002D);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
  color: var(--accent-color, #BC002D);
}

.bonsai-contacts__link:focus-visible {
  outline: 2px solid var(--accent-color, #BC002D);
  outline-offset: 2px;
}

.bonsai-contacts__label {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.bonsai-contacts__value {
  font-size: 13px;
  line-height: 1.3;
  color: var(--text-muted, #666);
  word-break: break-word;
}

@media (max-width: 1199px) {
  .bonsai-contacts__list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .bonsai-contacts {
    padding: 16px;
  }

  .bonsai-contacts__title {
    font-size: 24px;
  }
}

@media (max-width: 559px) {
  .bonsai-contacts__list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
