/**
 * Where a new member came from, read from a tagged link (?utm_source=tiktok,
 * or ?ref=card) on the page where they signed up. Only these words are kept,
 * so the column can't hold anything else. Client-safe.
 */

export const SOURCES = [
  'tiktok',
  'instagram',
  'youtube',
  'bluesky',
  'reddit',
  'discord',
  'x',
  'threads',
  'facebook',
  'whatsapp',
  'email',
  'newsletter',
  'press',
  'print',
  'screening',
  'friend',
  'card',
  'other',
] as const

export type Source = (typeof SOURCES)[number]

const ALIASES: Record<string, Source> = {
  tt: 'tiktok',
  ig: 'instagram',
  insta: 'instagram',
  reels: 'instagram',
  yt: 'youtube',
  shorts: 'youtube',
  bsky: 'bluesky',
  twitter: 'x',
  fb: 'facebook',
  wa: 'whatsapp',
  mail: 'email',
  poster: 'print',
  programme: 'print',
  qr: 'print',
  share: 'card',
  story: 'card',
}

/** A known source, 'other' for anything else that looks like a word, or null for nothing at all. */
export function normaliseSource(raw: unknown): Source | null {
  if (typeof raw !== 'string') return null
  const word = raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24)
  if (!word) return null
  if ((SOURCES as readonly string[]).includes(word)) return word as Source
  return ALIASES[word] || 'other'
}

/** The source named in a page's query string, if any. */
export function sourceFromSearch(search: string): Source | null {
  try {
    const params = new URLSearchParams(search)
    return normaliseSource(params.get('utm_source') || params.get('ref'))
  } catch {
    return null
  }
}

/** Only accounts this new can have a source recorded, so it's always the link they joined from. */
export const SOURCE_WINDOW_MS = 30 * 60 * 1000
