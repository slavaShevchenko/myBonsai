import type { Document as RichTextDocument } from '@contentful/rich-text-types'

export interface NormalizedImage {
  id: string
  url: string
}

export interface NormalizedBonsai {
  id: string
  title: string
  slug: string
  images: NormalizedImage[]
  description?: string
  price?: string
  videoLink?: string
  tags: string[]
  style?: string
  age?: number
  height?: number
  sold?: boolean
  updatedAt?: string
  createdAt?: string
}

// Карточка дерева для страницы /bonsai/:slug. description в CMS — markdown, поэтому
// здесь появляются его производные: готовый HTML для вывода и плоский текст для
// meta description и Product JSON-LD. В списке каталога их нет — общий payload 'bonsais'
// кормит карточки, где описание не показывается, и расти из-за него не должен.
export interface NormalizedBonsaiDetail extends NormalizedBonsai {
  descriptionHtml?: string
  descriptionText?: string
}

// Контакты: в CMS хранятся только «тип» и «значение», ссылки из них выводит
// shared/utils/contact-link.ts.
export interface NormalizedContact {
  id: string
  type: string
  content: string
}

// «Бонсай в работе» — анонс на главной: своя страница у записи не появляется,
// поэтому ни slug, ни цены/наличия здесь нет.
export interface NormalizedBonsaiInProgress {
  id: string
  title: string
  images: NormalizedImage[]
}

// Статья без тела: список, блок на главной и «Other articles» не должны тащить
// в payload весь rich text каждой записи.
export interface NormalizedArticleSummary {
  id: string
  title: string
  slug: string
  image: NormalizedImage | null
  excerpt: string
  createdAt: string
  updatedAt?: string
}

export interface NormalizedArticle extends NormalizedArticleSummary {
  // Rich Text документ Contentful, рендерится компонентом RichText.vue
  text: RichTextDocument | null
  // Слаги стилей, на страницы которых статья ссылается в своём тексте.
  // В списках не нужны, поэтому живут только здесь, а не в NormalizedArticleSummary.
  styles: string[]
}