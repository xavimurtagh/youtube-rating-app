import { describe, expect, it } from 'vitest'
import { POLLS } from '../lib/polls'
import { publicPaths, robotsTxt, sitemapXml, verificationCode } from '../lib/searchPages'

const poll = POLLS[0]

describe('the sitemap', () => {
  it('points at the poll while it runs, and its results once they are out', () => {
    expect(publicPaths([poll], new Date(poll.opensAt))).toContain(`/polls/${poll.slug}`)
    const after = publicPaths([poll], new Date(new Date(poll.publishedAt).getTime() + 1000))
    expect(after).toContain(`/polls/${poll.slug}/results`)
    expect(after).not.toContain(`/polls/${poll.slug}`)
  })

  it('never lists members’ pages', () => {
    const paths = publicPaths(POLLS)
    expect(paths.some((p) => /^\/(profile|lists|five|watch|admin|settings)/.test(p))).toBe(false)
  })

  it('writes full, escaped addresses', () => {
    const xml = sitemapXml('https://example.com', ['/', '/a?b=1&c=2'])
    expect(xml).toContain('<loc>https://example.com/</loc>')
    expect(xml).toContain('<loc>https://example.com/a?b=1&amp;c=2</loc>')
  })
})

describe('robots.txt', () => {
  it('keeps crawlers out of the API but lets link previews fetch their pictures', () => {
    const txt = robotsTxt('https://example.com')
    expect(txt).toContain('Allow: /api/og/')
    expect(txt).toContain('Disallow: /api/')
    expect(txt).toContain('Sitemap: https://example.com/sitemap.xml')
  })
})

describe('the Google verification code', () => {
  const code = 'abcDEF_123-ghiJKL456'
  it('takes the bare code or the whole tag', () => {
    expect(verificationCode(code)).toBe(code)
    expect(verificationCode(` ${code} `)).toBe(code)
    expect(verificationCode(`<meta name="google-site-verification" content="${code}" />`)).toBe(code)
  })
  it('ignores anything else', () => {
    expect(verificationCode(undefined)).toBeNull()
    expect(verificationCode('')).toBeNull()
    expect(verificationCode('"><script>')).toBeNull()
  })
})
