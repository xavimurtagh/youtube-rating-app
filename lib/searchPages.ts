import type { PollConfig } from './polls'
import { phaseOf } from './polls'

/**
 * What search engines are told about: the public pages that mean something to
 * someone who has never signed in. Members' own pages (profiles, lists, fives)
 * are left out on purpose. They can be shared by whoever made them, but we
 * don't hand search engines a directory of our members.
 */
const PAGES = ['/', '/how-it-works', '/polls', '/privacy', '/terms', '/security']

/** Pages for the sitemap: the fixed ones, then each poll at the address that suits its phase. */
export function publicPaths(polls: PollConfig[], now: Date = new Date()): string[] {
  return [
    ...PAGES,
    ...polls.map((p) => (phaseOf(p, now) === 'results' ? `/polls/${p.slug}/results` : `/polls/${p.slug}`)),
  ]
}

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function sitemapXml(origin: string, paths: string[]): string {
  const urls = paths.map((path) => `  <url><loc>${escapeXml(origin + path)}</loc></url>`)
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

/** The API has nothing to read, except the pictures that link previews fetch. */
export function robotsTxt(origin: string): string {
  return ['User-agent: *', 'Allow: /api/og/', 'Disallow: /api/', '', `Sitemap: ${origin}/sitemap.xml`, ''].join('\n')
}

/**
 * The code from Search Console's "HTML tag" method. Accepts the bare code or
 * the whole tag pasted in, because the whole tag is what Google's copy button
 * gives you. Anything else is ignored.
 */
export function verificationCode(value: string | undefined): string | null {
  if (!value) return null
  const code = (value.match(/content=["']([^"']+)["']/i)?.[1] ?? value).trim()
  return /^[A-Za-z0-9_-]{10,100}$/.test(code) ? code : null
}
