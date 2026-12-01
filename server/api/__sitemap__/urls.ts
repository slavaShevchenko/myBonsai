import { fetchBonsais } from '../../utils/bonsai'
import { fetchArticleSummaries } from '../../utils/article'
import { getAllStyles } from '#shared/data/styles'

export default defineSitemapEventHandler(async () => {
  const bonsais = await fetchBonsais()
  const styles = getAllStyles()
  const articles = await fetchArticleSummaries()

  const bonsaiUrls = bonsais.map((bonsai) => {
    return asSitemapUrl({
      loc: `/bonsai/${bonsai.slug}`,
      // Реальная дата последнего изменения записи в Contentful
      ...(bonsai.updatedAt ? { lastmod: bonsai.updatedAt } : {}),
      changefreq: 'weekly',
      priority: 0.8,
      images: bonsai.images.slice(0, 5).map((img) => ({
        loc: img.url,
        title: bonsai.title,
      })),
    })
  })

  // Статичные страницы стилей: данные лежат в коде,
  // поэтому lastmod не указываем — не обманываем поисковик
  const styleUrls = styles.map((style) => {
    return asSitemapUrl({
      loc: `/bonsai/style/${style.slug}`,
      changefreq: 'monthly',
      priority: 0.7,
    })
  })

  // Статьи: lastmod — реальная дата правки записи, приоритет ниже товарных страниц,
  // потому что раздел вспомогательный. /articles (список) модуль добавляет сам как
  // статический маршрут; сюда попадают только страницы отдельных статей.
  const articleUrls = articles.map((article) => {
    return asSitemapUrl({
      loc: `/articles/${article.slug}`,
      ...(article.updatedAt ? { lastmod: article.updatedAt } : {}),
      changefreq: 'monthly',
      priority: 0.6,
      ...(article.image
        ? { images: [{ loc: article.image.url, title: article.title }] }
        : {}),
    })
  })

  return [...bonsaiUrls, ...styleUrls, ...articleUrls]
})