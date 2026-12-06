import { join } from 'node:path'
import { expect, test } from './fixtures.ts'

test('public SEO files and dynamic per-route metadata, canonical, hreflang and JSON-LD work', async ({ page, request }, testInfo) => {
  for (const [path, expectedType] of [
    ['./robots.txt', /text\/plain/],
    ['./sitemap.xml', /xml/],
    ['./og-image.png', /image\/png/],
    ['./apple-touch-icon.png', /image\/png/],
    ['./site.webmanifest', /manifest|json/],
  ] as const) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(200)
    expect(response.headers()['content-type'] ?? '', path).toMatch(expectedType)
  }
  expect(await (await request.get('./robots.txt')).text()).toContain('Sitemap: https://thenobleproject.org/sitemap.xml')
  const sitemapText = await (await request.get('./sitemap.xml')).text()
  expect(sitemapText).toContain('view=monthly&amp;episode=monthly-life-001')
  expect(sitemapText).toContain('view=monthly&amp;episode=monthly-life-004')
  expect(sitemapText).toContain('view=topics')

  await page.goto('./?lang=en')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://thenobleproject.org/')
  await expect(page.locator('link[rel="alternate"][hreflang="ur"]')).toHaveAttribute('href', 'https://thenobleproject.org/?lang=ur')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://thenobleproject.org/og-image.png')
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /index, follow/)
  if (process.env.UI_SNAPSHOT_DIR) {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(750)
    await page.screenshot({ path: join(process.env.UI_SNAPSHOT_DIR, `home-28-en-light-${testInfo.project.name}.png`), fullPage: true })
    await page.goto('./?lang=ur&scoutTheme=dark')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(750)
    await page.screenshot({ path: join(process.env.UI_SNAPSHOT_DIR, `home-28-ur-dark-${testInfo.project.name}.png`), fullPage: true })
    await page.goto('./?view=audiobooks&lang=en&scoutTheme=light')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(750)
    await page.screenshot({ path: join(process.env.UI_SNAPSHOT_DIR, `audiobooks-28-${testInfo.project.name}.png`), fullPage: true })
    await page.goto('./?view=monthly&lang=en&scoutTheme=light')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(750)
    await page.screenshot({ path: join(process.env.UI_SNAPSHOT_DIR, `monthly-28-${testInfo.project.name}.png`), fullPage: true })
  }

  await page.goto('./?view=monthly&episode=monthly-life-001&lang=ur')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://thenobleproject.org/?view=monthly&episode=monthly-life-001&lang=ur')
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'ur_PK')
  const ld = JSON.parse((await page.locator('script#route-structured-data').textContent()) ?? '{}')
  expect(JSON.stringify(ld)).toContain('PodcastEpisode')

  await page.goto('./?view=saved&lang=en')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow')
})
