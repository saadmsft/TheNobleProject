import { audiobook } from './audiobooks.ts'
import { shelfLabels, topicLabels } from './catalog.ts'
import { translate } from './i18n.ts'
import { narrations } from './library.ts'
import { monthlyBook, monthlyEpisodes } from './monthly-series.ts'
import type { MonthlyEpisode } from './monthly-series.ts'
import { topicsBook, topicsEpisodes } from './topics-series.ts'
import type { Route } from './route.ts'
import { shelves, topicsByShelf } from './schema.ts'
import type { Language, Narration, Shelf } from './schema.ts'

export const siteOrigin = 'https://thenobleproject.org'
export const siteUrl = `${siteOrigin}/`
export const ogImageUrl = `${siteOrigin}/og-image.png`
export const canonicalRepositoryUrl = 'https://github.com/saadmsft/TheNobleProject'

const indexRobots = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
const noindexRobots = 'noindex, follow'

export type SeoMetadata = {
  title: string
  description: string
  canonicalUrl: string
  alternates: { en: string; ur: string; xDefault: string }
  robots: string
  ogType: 'website' | 'article'
  ogLocale: 'en_US' | 'ur_PK'
  ogAlternateLocale: 'ur_PK' | 'en_US'
  structuredData: Record<string, unknown>
}

function isoDuration(seconds: number) {
  const total = Math.max(1, Math.round(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  return `PT${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${secs || (!hours && !minutes) ? `${secs}S` : ''}`
}

function buildCanonicalHref(route: Route, language?: Language): string {
  const url = new URL(siteUrl)
  const effectiveShelf: Shelf = route.shelf === 'all' ? 'appearance' : route.shelf
  if (route.view !== 'home') url.searchParams.set('view', route.view)
  if (route.view === 'story' || route.view === 'journey' || route.view === 'listen') {
    url.searchParams.set('shelf', effectiveShelf)
    if (route.topic !== 'all') url.searchParams.set('topic', route.topic)
  } else if ((route.view === 'collection' || route.view === 'sources') && route.shelf !== 'all') {
    url.searchParams.set('shelf', route.shelf)
  }
  if (route.view === 'collection' && route.topic !== 'all') {
    url.searchParams.set('topic', route.topic)
  }
  if ((route.view === 'monthly' || route.view === 'topics') && route.episode) {
    url.searchParams.set('episode', route.episode)
  }
  if (language) url.searchParams.set('lang', language)
  return url.toString()
}

export function buildSeoMetadata(
  route: Route,
  language: Language,
  selectedNarration?: Narration,
  monthlyEpisode?: MonthlyEpisode,
): SeoMetadata {
  const siteName = translate(language, 'name')
  const journeyShelf: Shelf = route.shelf === 'all' ? 'appearance' : route.shelf
  const privateView = route.view === 'saved' || route.view === 'reading'

  let title = `${siteName} | ${language === 'ur' ? 'حلیہ، اخلاق اور سیرتِ نبوی ﷺ' : 'Appearance, Character & Life'}`
  let description = language === 'ur'
    ? 'نبی کریم ﷺ کے حلیۂ مبارک، اخلاق اور سیرت کا مستند عربی روایات، اردو و انگریزی بیانیے، آڈیو بکس اور ماہانہ سلسلے کے ساتھ مطالعہ کیجیے۔ کوئی تصویر یا خاکہ شامل نہیں۔'
    : 'Explore the appearance, character, and life of Prophet Muhammad ﷺ through source-linked Arabic hadith, English & Urdu stories, audiobooks, and the Monthly Series. No depictions.'
  let ogType: 'website' | 'article' = 'website'

  if (selectedNarration) {
    title = `${selectedNarration.title[language]} | ${siteName}`
    description = selectedNarration.summary[language]
    ogType = 'article'
  } else if (route.view === 'monthly' && monthlyEpisode) {
    title = `${monthlyEpisode.title[language]} | ${translate(language, 'monthly')} | ${siteName}`
    description = monthlyEpisode.summary[language]
    ogType = 'article'
  } else if (route.view === 'monthly') {
    title = `${translate(language, 'monthly')} | ${siteName}`
    description = language === 'ur'
      ? 'سیرتِ نبوی ﷺ پر انگریزی اور اردو میں ماہانہ صوتی سلسلہ، مستند مآخذ، تحریری متن اور باب وار سماعت کے ساتھ۔'
      : 'The Noble Life Monthly Series — long-form English and Urdu audio journeys through the life of Prophet Muhammad ﷺ, with verified sources and transcripts.'
  } else if (route.view === 'topics' && monthlyEpisode) {
    title = `${monthlyEpisode.title[language]} | ${translate(language, 'topics')} | ${siteName}`
    description = monthlyEpisode.summary[language]
    ogType = 'article'
  } else if (route.view === 'topics') {
    title = `${translate(language, 'topics')} | ${siteName}`
    description = language === 'ur'
      ? 'تفکر اور منتخب موضوعات پر انگریزی اور اردو میں تفصیلی صوتی سلسلہ، مستند مآخذ اور تحریری متن کے ساتھ۔'
      : 'Thoughts & Topics — long-form bilingual English and Urdu audio explorations of selected Islamic themes, with verified sources and transcripts.'
  } else if (route.view === 'audiobooks') {
    title = `${language === 'ur' ? 'آڈیو بکس' : 'The Noble Audiobooks'} | ${siteName}`
    description = language === 'ur'
      ? 'حلیۂ مبارک، اخلاقِ نبوی اور سیرتِ نبوی ﷺ کی تین اردو اور انگریزی آڈیو بکس، باب وار فہرست اور اصل مآخذ کے ساتھ سنیں۔'
      : 'Listen to three bilingual English and Urdu audiobooks on the Appearance, Character, and Life of Prophet Muhammad ﷺ, with chapter navigation and verified sources.'
  } else if (route.view === 'listen') {
    const bookName = shelfLabels[journeyShelf][language]
    title = `${bookName} · ${translate(language, 'audiobooks')} | ${siteName}`
    description = language === 'ur'
      ? `${bookName} کی مکمل اردو اور انگریزی آڈیو بک سنیں، تحریری متن اور مستند مآخذ کے ساتھ۔`
      : `Listen to ${bookName} in English and Urdu with chapter markers, full spoken transcripts, and verified hadith references.`
  } else if (route.view === 'story' || route.view === 'journey') {
    const shelfName = shelfLabels[journeyShelf][language]
    const topicSuffix = route.topic !== 'all' ? ` · ${topicLabels[route.topic][language]}` : ''
    title = `${shelfName}${topicSuffix} | ${siteName}`
    description = translate(language, journeyShelf === 'appearance' ? 'appearanceIntroduction' : journeyShelf === 'character' ? 'characterIntroduction' : 'lifeIntroduction')
  } else if (route.view === 'collection') {
    const shelfPart = route.shelf === 'all' ? translate(language, 'browseTitle') : shelfLabels[route.shelf][language]
    const topicPart = route.topic !== 'all' ? ` · ${topicLabels[route.topic][language]}` : ''
    title = `${shelfPart}${topicPart} | ${siteName}`
    description = translate(language, 'browseDescription')
  } else if (route.view === 'guide') {
    title = `${translate(language, 'guide')} | ${siteName}`
    description = translate(language, 'guideIntro')
  } else if (route.view === 'sources') {
    title = `${translate(language, 'sources')} | ${siteName}`
    description = translate(language, 'projectSourcesIntro')
  } else if (route.view === 'reading') {
    title = `${translate(language, 'reading')} | ${siteName}`
    description = translate(language, 'privacy')
  } else if (route.view === 'saved') {
    title = `${translate(language, 'saved')} | ${siteName}`
    description = translate(language, 'savedDescription')
  }

  const canonicalUrl = buildCanonicalHref(route, route.view === 'home' && language === 'en' ? undefined : language)
  const alternates = {
    en: buildCanonicalHref(route, 'en'),
    ur: buildCanonicalHref(route, 'ur'),
    xDefault: buildCanonicalHref(route),
  }

  const organization = {
    '@type': 'Organization',
    '@id': `${siteOrigin}/#organization`,
    name: 'The Noble Project',
    alternateName: 'دی نوبل پروجیکٹ',
    url: siteUrl,
    logo: `${siteOrigin}/icon-512.png`,
    sameAs: [canonicalRepositoryUrl],
  }

  const website = {
    '@type': 'WebSite',
    '@id': `${siteOrigin}/#website`,
    name: 'The Noble Project',
    alternateName: 'دی نوبل پروجیکٹ',
    url: siteUrl,
    description: 'Explore the appearance, character, and life of Prophet Muhammad ﷺ through source-linked Arabic hadith, English & Urdu stories, audiobooks, and the Monthly Series.',
    inLanguage: ['en', 'ur', 'ar'],
    publisher: { '@id': `${siteOrigin}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteOrigin}/?view=collection&q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }

  const graph: Record<string, unknown>[] = [organization, website]

  if (selectedNarration) {
    graph.push({
      '@type': 'Article',
      headline: selectedNarration.title[language],
      description: selectedNarration.summary[language],
      inLanguage: language,
      dateModified: selectedNarration.checkedAt,
      citation: selectedNarration.source.url,
      isBasedOn: selectedNarration.source.url,
      isPartOf: { '@id': `${siteOrigin}/#website` },
      publisher: { '@id': `${siteOrigin}/#organization` },
    })
  } else if ((route.view === 'monthly' || route.view === 'topics') && monthlyEpisode) {
    const isTopics = route.view === 'topics'
    const book = isTopics ? topicsBook(monthlyEpisode, language) : monthlyBook(monthlyEpisode, language)
    const primaryTrack = book.chapters[0]?.track
    graph.push({
      '@type': 'PodcastEpisode',
      name: monthlyEpisode.title[language],
      description: monthlyEpisode.summary[language],
      url: canonicalUrl,
      datePublished: monthlyEpisode.publishedOn,
      inLanguage: language,
      timeRequired: isoDuration(book.duration),
      partOfSeries: {
        '@type': 'PodcastSeries',
        name: isTopics ? 'The Noble Project — Thoughts & Topics' : 'The Noble Life — Monthly Series',
        url: `${siteOrigin}/?view=${isTopics ? 'topics' : 'monthly'}`,
      },
      ...(primaryTrack ? {
        associatedMedia: {
          '@type': 'AudioObject',
          contentUrl: `${siteOrigin}/${primaryTrack.asset}`,
          encodingFormat: 'audio/mpeg',
          duration: isoDuration(primaryTrack.durationSeconds),
          inLanguage: language,
        },
      } : {}),
    })
  } else if (route.view === 'listen') {
    const book = audiobook(journeyShelf, language)
    graph.push({
      '@type': 'Audiobook',
      name: shelfLabels[journeyShelf][language],
      description,
      url: canonicalUrl,
      inLanguage: language,
      duration: isoDuration(book.duration),
      numberOfPages: book.chapters.length,
      publisher: { '@id': `${siteOrigin}/#organization` },
    })
  } else {
    graph.push({
      '@type': route.view === 'home' || route.view === 'collection' || route.view === 'audiobooks' || route.view === 'monthly' || route.view === 'topics' ? 'CollectionPage' : 'WebPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: language,
      isPartOf: { '@id': `${siteOrigin}/#website` },
    })
  }

  return {
    title,
    description,
    canonicalUrl,
    alternates,
    robots: privateView ? noindexRobots : indexRobots,
    ogType,
    ogLocale: language === 'ur' ? 'ur_PK' : 'en_US',
    ogAlternateLocale: language === 'ur' ? 'en_US' : 'ur_PK',
    structuredData: { '@context': 'https://schema.org', '@graph': graph },
  }
}

function upsertMeta(attribute: 'name' | 'property', key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function upsertLink(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`
  let tag = document.head.querySelector<HTMLLinkElement>(selector)
  if (!tag) {
    tag = document.createElement('link')
    tag.setAttribute('rel', rel)
    if (hreflang) tag.setAttribute('hreflang', hreflang)
    document.head.appendChild(tag)
  }
  tag.setAttribute('href', href)
}

export function applySeoMetadata(meta: SeoMetadata) {
  if (typeof document === 'undefined') return
  document.title = meta.title
  upsertMeta('name', 'description', meta.description)
  upsertMeta('name', 'robots', meta.robots)
  upsertMeta('property', 'og:title', meta.title)
  upsertMeta('property', 'og:description', meta.description)
  upsertMeta('property', 'og:type', meta.ogType)
  upsertMeta('property', 'og:url', meta.canonicalUrl)
  upsertMeta('property', 'og:locale', meta.ogLocale)
  upsertMeta('property', 'og:locale:alternate', meta.ogAlternateLocale)
  upsertMeta('property', 'og:image', ogImageUrl)
  upsertMeta('name', 'twitter:title', meta.title)
  upsertMeta('name', 'twitter:description', meta.description)
  upsertMeta('name', 'twitter:image', ogImageUrl)
  upsertLink('canonical', meta.canonicalUrl)
  upsertLink('alternate', meta.alternates.en, 'en')
  upsertLink('alternate', meta.alternates.ur, 'ur')
  upsertLink('alternate', meta.alternates.xDefault, 'x-default')
  let script = document.head.querySelector<HTMLScriptElement>('script#route-structured-data')
  if (!script) {
    script = document.createElement('script')
    script.id = 'route-structured-data'
    script.type = 'application/ld+json'
    document.head.appendChild(script)
  }
  script.textContent = JSON.stringify(meta.structuredData)
}

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

export function buildSitemapXml(lastModified?: string): string {
  const latestChecked = lastModified
    ?? [...narrations.map((row) => row.checkedAt), ...monthlyEpisodes.map((episode) => episode.publishedOn), ...topicsEpisodes.map((episode) => episode.publishedOn)].sort().at(-1)
    ?? '2026-12-06'

  type SitemapGroup = { en: string; ur: string; xDefault: string; priority: string; changefreq: string; lastmod: string }
  const groups: SitemapGroup[] = [
    { en: `${siteUrl}?lang=en`, ur: `${siteUrl}?lang=ur`, xDefault: siteUrl, priority: '1.0', changefreq: 'weekly', lastmod: latestChecked },
    { en: `${siteUrl}?view=audiobooks&lang=en`, ur: `${siteUrl}?view=audiobooks&lang=ur`, xDefault: `${siteUrl}?view=audiobooks`, priority: '0.9', changefreq: 'monthly', lastmod: latestChecked },
    { en: `${siteUrl}?view=monthly&lang=en`, ur: `${siteUrl}?view=monthly&lang=ur`, xDefault: `${siteUrl}?view=monthly`, priority: '0.9', changefreq: 'monthly', lastmod: latestChecked },
    { en: `${siteUrl}?view=topics&lang=en`, ur: `${siteUrl}?view=topics&lang=ur`, xDefault: `${siteUrl}?view=topics`, priority: '0.9', changefreq: 'monthly', lastmod: latestChecked },
    { en: `${siteUrl}?view=collection&lang=en`, ur: `${siteUrl}?view=collection&lang=ur`, xDefault: `${siteUrl}?view=collection`, priority: '0.8', changefreq: 'monthly', lastmod: latestChecked },
    { en: `${siteUrl}?view=guide&lang=en`, ur: `${siteUrl}?view=guide&lang=ur`, xDefault: `${siteUrl}?view=guide`, priority: '0.7', changefreq: 'monthly', lastmod: latestChecked },
    { en: `${siteUrl}?view=sources&lang=en`, ur: `${siteUrl}?view=sources&lang=ur`, xDefault: `${siteUrl}?view=sources`, priority: '0.7', changefreq: 'monthly', lastmod: latestChecked },
  ]

  for (const episode of monthlyEpisodes) {
    groups.push({
      en: `${siteUrl}?view=monthly&episode=${episode.id}&lang=en`,
      ur: `${siteUrl}?view=monthly&episode=${episode.id}&lang=ur`,
      xDefault: `${siteUrl}?view=monthly&episode=${episode.id}`,
      priority: '0.9',
      changefreq: 'monthly',
      lastmod: episode.publishedOn,
    })
  }

  for (const episode of topicsEpisodes) {
    groups.push({
      en: `${siteUrl}?view=topics&episode=${episode.id}&lang=en`,
      ur: `${siteUrl}?view=topics&episode=${episode.id}&lang=ur`,
      xDefault: `${siteUrl}?view=topics&episode=${episode.id}`,
      priority: '0.9',
      changefreq: 'monthly',
      lastmod: episode.publishedOn,
    })
  }

  for (const shelf of shelves) {
    for (const [view, priority] of [['story', '0.9'], ['listen', '0.8'], ['collection', '0.8'], ['journey', '0.7']] as const) {
      groups.push({
        en: `${siteUrl}?view=${view}&shelf=${shelf}&lang=en`,
        ur: `${siteUrl}?view=${view}&shelf=${shelf}&lang=ur`,
        xDefault: `${siteUrl}?view=${view}&shelf=${shelf}`,
        priority,
        changefreq: 'monthly',
        lastmod: latestChecked,
      })
    }
    for (const topic of topicsByShelf[shelf]) {
      groups.push({
        en: `${siteUrl}?view=story&shelf=${shelf}&topic=${topic}&lang=en`,
        ur: `${siteUrl}?view=story&shelf=${shelf}&topic=${topic}&lang=ur`,
        xDefault: `${siteUrl}?view=story&shelf=${shelf}&topic=${topic}`,
        priority: '0.6',
        changefreq: 'monthly',
        lastmod: latestChecked,
      })
    }
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ]
  for (const group of groups) {
    const locs = group.xDefault === siteUrl ? [siteUrl, group.ur] : [group.en, group.ur]
    for (const loc of locs) {
      lines.push(
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${group.lastmod}</lastmod>`,
        `    <changefreq>${group.changefreq}</changefreq>`,
        `    <priority>${group.priority}</priority>`,
        `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(group.en)}" />`,
        `    <xhtml:link rel="alternate" hreflang="ur" href="${escapeXml(group.ur)}" />`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(group.xDefault)}" />`,
        '  </url>',
      )
    }
  }
  lines.push('</urlset>', '')
  return lines.join('\n')
}
