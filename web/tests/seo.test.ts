import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSeoMetadata, buildSitemapXml, ogImageUrl, siteUrl } from '../src/lib/seo.ts'
import { parseRoute } from '../src/lib/route.ts'
import { narrations } from '../src/lib/library.ts'
import { monthlyEpisodes } from '../src/lib/monthly-series.ts'
import { topicsEpisodes } from '../src/lib/topics-series.ts'

test('SEO metadata sets canonical URLs, hreflang alternates, robots and structured data across routes', () => {
  const home = buildSeoMetadata(parseRoute(new URL(`${siteUrl}?scoutTheme=dark`)), 'en')
  assert.equal(home.canonicalUrl, siteUrl)
  assert.equal(home.alternates.en, `${siteUrl}?lang=en`)
  assert.equal(home.alternates.ur, `${siteUrl}?lang=ur`)
  assert.equal(home.alternates.xDefault, siteUrl)
  assert.match(home.robots, /^index, follow/)
  assert.equal(home.ogLocale, 'en_US')
  assert.ok(JSON.stringify(home.structuredData).includes('SearchAction'))
  assert.equal(ogImageUrl, 'https://thenobleproject.org/og-image.png')

  const saved = buildSeoMetadata(parseRoute(new URL(`${siteUrl}?view=saved&lang=ur`)), 'ur')
  assert.equal(saved.robots, 'noindex, follow')
  assert.equal(saved.ogLocale, 'ur_PK')

  const reading = buildSeoMetadata(parseRoute(new URL(`${siteUrl}?view=reading&lang=en`)), 'en')
  assert.equal(reading.robots, 'noindex, follow')

  const episode = monthlyEpisodes.find((item) => item.id === 'monthly-life-001')
  assert.ok(episode)
  const monthly = buildSeoMetadata(
    parseRoute(new URL(`${siteUrl}?view=monthly&episode=${episode.id}&lang=ur`)),
    'ur',
    undefined,
    episode,
  )
  assert.equal(monthly.ogType, 'article')
  assert.match(monthly.title, new RegExp(episode.title.ur))
  assert.equal(monthly.canonicalUrl, `${siteUrl}?view=monthly&episode=${episode.id}&lang=ur`)
  const monthlyJson = JSON.stringify(monthly.structuredData)
  assert.match(monthlyJson, /PodcastEpisode/)
  assert.match(monthlyJson, /AudioObject/)
  assert.match(monthlyJson, /PT11M47S/)

  const topicEpisode = topicsEpisodes[0]
  assert.ok(topicEpisode)
  const topicSeo = buildSeoMetadata(
    parseRoute(new URL(`${siteUrl}?view=topics&episode=${topicEpisode.id}&lang=en`)),
    'en',
    undefined,
    topicEpisode,
  )
  assert.equal(topicSeo.ogType, 'article')
  assert.equal(topicSeo.canonicalUrl, `${siteUrl}?view=topics&episode=${topicEpisode.id}&lang=en`)
  assert.match(JSON.stringify(topicSeo.structuredData), /Thoughts & Topics/)

  const narration = narrations[0]
  const article = buildSeoMetadata(
    parseRoute(new URL(`${siteUrl}?view=collection&shelf=all&q=ignored&lang=en#narration/${narration.id}`)),
    'en',
    narration,
  )
  assert.equal(article.ogType, 'article')
  assert.equal(article.canonicalUrl, `${siteUrl}?view=collection&lang=en`)
  assert.match(JSON.stringify(article.structuredData), /"Article"/)
})

test('generated sitemap lists bilingual public routes, monthly episodes and excludes private views', () => {
  const xml = buildSitemapXml('2026-12-06')
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/)
  assert.match(xml, /<loc>https:\/\/thenobleproject\.org\/<\/loc>/)
  assert.match(xml, /hreflang="en"/)
  assert.match(xml, /hreflang="ur"/)
  assert.match(xml, /hreflang="x-default"/)
  assert.match(xml, /view=audiobooks/)
  assert.match(xml, /view=monthly&amp;episode=monthly-life-001/)
  assert.match(xml, /view=monthly&amp;episode=monthly-life-004/)
  assert.match(xml, /view=topics/)
  assert.doesNotMatch(xml, /view=saved|view=reading/)
})
