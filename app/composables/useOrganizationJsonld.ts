import type { NormalizedContact } from '#shared/types/contentful'
import { contactHref, contactPhone } from '#shared/utils/contact-link'

export function useOrganizationJsonld(
  contacts: Ref<NormalizedContact[]> | ComputedRef<NormalizedContact[]> | null = null
) {
  const config = useRuntimeConfig()
  const baseUrl = config.public.siteUrl

  const jsonLd = computed(() => {
    const sameAs: string[] = []
    const contactPoint: any[] = []

    // Если контакты переданы — берём реальные данные из CMS
    if (contacts) {
      const list = unref(contacts) ?? []

      const phone = list.find((c) => c.type.toLowerCase().includes('phone'))
      const email = list.find((c) => c.type.toLowerCase().includes('mail'))
      const instagram = list.find((c) => c.type.toLowerCase().includes('instagram'))
      const whatsapp = list.find((c) => c.type.toLowerCase().includes('whatsapp'))

      if (phone) {
        // Тот же разбор номера, что и у видимой ссылки tel: — иначе разметка и кнопка
        // на странице могут разойтись.
        const telephone = contactPhone(phone.content)
        if (telephone) {
          contactPoint.push({
            '@type': 'ContactPoint',
            telephone,
            contactType: 'customer service',
            availableLanguage: ['English'],
          })
        }
      }

      if (email) {
        contactPoint.push({
          '@type': 'ContactPoint',
          email: email.content,
          contactType: 'customer service',
          availableLanguage: ['English'],
        })
      }

      if (instagram) {
        const url = contactHref(instagram.type, instagram.content)
        if (url) sameAs.push(url)
      }

      if (whatsapp) {
        const url = contactHref(whatsapp.type, whatsapp.content)
        if (url) sameAs.push(url)
      }
    }

    const result: any = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'My Bonsai',
      url: baseUrl,
      logo: `${baseUrl}/header-desktop.webp`,
      sameAs,
    }

    if (contactPoint.length) {
      result.contactPoint = contactPoint
    }

    return result
  })

  useHead({
    script: [
      {
        type: 'application/ld+json',
        innerHTML: JSON.stringify(jsonLd.value),
      },
    ],
  })
}