export type ContactChannel =
  | 'phone'
  | 'email'
  | 'whatsapp'
  | 'instagram'
  | 'facebook'
  | 'link'
  | 'text'

// Порядок проверок важен: «wa» — подстрока короткая, поэтому whatsapp идёт после
// mail и instagram, как и в исходной эвристике страницы /contacts.
const TYPE_RULES: Array<[ContactChannel, RegExp]> = [
  ['phone', /phone|tel|mobile/],
  ['email', /mail/],
  ['instagram', /instagram/],
  ['whatsapp', /whatsapp|wa/],
  ['facebook', /facebook/],
  ['link', /web|site|social/],
]

export function contactChannel(type: string, content: string): ContactChannel {
  const t = type.toLowerCase()

  for (const [channel, rule] of TYPE_RULES) {
    if (rule.test(t)) return channel
  }

  const c = content.trim()
  if (c.includes('@') && !c.startsWith('http')) return 'email'
  if (c.startsWith('http://') || c.startsWith('https://') || c.startsWith('www.')) return 'link'
  return 'text'
}

// Номер собираем из всех цифровых групп значения: в CMS его пишут и слитно
// («353873395697 Andrii»), и с пробелами («+353 87 339 5697»), а имя контакта цифр не
// содержит. Однозначные группы («ext 2») игнорируем. «+» добавляем всегда: tel: без кода
// страны не работает у посетителей из-за границы.
export function contactPhone(content: string): string {
  const digits = (content.match(/\d{2,}/g) ?? []).join('')
  return digits ? `+${digits}` : ''
}

// Имя аккаунта без «@» и без префикса профиля.
export function contactHandle(channel: ContactChannel, content: string): string {
  const c = content.trim()

  if (channel === 'instagram') {
    return c.replace(/^@/, '').replace(/^https?:\/\/(?:www\.)?instagram\.com\//, '')
  }
  if (channel === 'whatsapp') {
    return c.replace(/^@/, '').replace(/^https?:\/\/(?:wa\.me\/?|api\.whatsapp\.com\/send\?phone=)/, '')
  }
  if (channel === 'facebook') {
    return c.replace(/^@/, '').replace(/^https?:\/\/(?:www\.)?facebook\.com\//, '')
  }

  return c
}

export function contactHref(type: string, content: string): string | null {
  const c = content.trim()
  if (!c) return null

  const channel = contactChannel(type, content)

  switch (channel) {
    case 'phone': {
      const phone = contactPhone(c)
      return phone ? `tel:${phone}` : null
    }
    case 'email':
      return `mailto:${c}`
    case 'instagram':
    case 'whatsapp':
    case 'facebook': {
      const handle = contactHandle(channel, c)
      if (!handle) return null
      const host = channel === 'whatsapp' ? 'wa.me' : `${channel}.com`
      return `https://${host}/${handle}`
    }
    case 'link':
      return c.startsWith('http://') || c.startsWith('https://') ? c : `https://${c}`
    default:
      return null
  }
}
