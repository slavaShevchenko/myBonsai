import type { NormalizedContact } from '#shared/types/contentful'
import { contactChannel, contactHref, type ContactChannel } from './contact-link'

interface Enquiry {
  title: string
  url: string
  sold?: boolean
  message?: string
  subject?: string
}

// Одинаковая ссылка у основной кнопки и в списке контактов под описанием.
export function enquiryHref(channel: ContactChannel, href: string, enquiry: Enquiry): string {
  const { title, url, sold } = enquiry
  const message = enquiry.message ?? (sold
    ? `Hello! I saw that the bonsai "${title}" is sold. Could you help me find a similar one? ${url}`
    : `Hello! I am interested in the bonsai "${title}". Is it still available? ${url}`)
  if (channel === 'whatsapp') return `${href}?text=${encodeURIComponent(message)}`
  if (channel === 'email') {
    const subject = enquiry.subject ?? (sold ? `Looking for a bonsai similar to ${title}` : `Enquiry about ${title}`)
    return `${href}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
  }
  return href
}

export function primaryContact(contacts: NormalizedContact[], enquiry: Enquiry) {
  const priority = ['whatsapp', 'email', 'phone', 'instagram', 'facebook', 'link'] as const
  for (const channel of priority) {
    for (const { type, content } of contacts) {
      if (contactChannel(type, content) !== channel) continue
      const href = contactHref(type, content)
      if (!href) continue
      const label = {
        whatsapp: enquiry.sold ? 'Ask for similar on WhatsApp' : 'Ask on WhatsApp',
        email: enquiry.sold ? 'Email about similar trees' : 'Email the grower',
        phone: 'Call the grower',
        instagram: 'Open Instagram',
        facebook: 'Open Facebook',
        link: 'Visit website',
      }[channel]
      return { channel, href: enquiryHref(channel, href, enquiry), label, external: href.startsWith('http') }
    }
  }
  return null
}
