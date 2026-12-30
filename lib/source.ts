/**
 * Where a visitor or a new member came from: a link's own tag
 * (?utm_source=tiktok, or ?ref=card), or else what `lib/steps.ts` can tell.
 * Only these words are kept, so nothing else can be. Client-safe.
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
  'search', // Google and the like.
  'direct', // Nothing says: typed in, or the link was cut off.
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
  google: 'search',
  bing: 'search',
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

/**
 * Which series of posts a link came from (?utm_campaign=tier). A fixed set of
 * words again, so it says which kind of post works without storing anything else.
 */
export const CAMPAIGNS = [
  'dinner',
  'tier',
  'changed',
  'instead',
  'skit',
  'replies',
  'pairings',
  'app',
  'poll',
  'five',
  'year',
  'lists',
  'tiny',
  'gems',
  'menu',
  'taste',
  'launch',
  'other',
] as const

export type Campaign = (typeof CAMPAIGNS)[number]

const CAMPAIGN_ALIASES: Record<string, Campaign> = {
  stier: 'tier',
  tierlist: 'tier',
  changedmylife: 'changed',
  doomscroll: 'instead',
  doomscrolling: 'instead',
  christmas: 'pairings',
  pairing: 'pairings',
  eating: 'dinner',
  food: 'menu',
  tinylist: 'tiny',
  nostalgia: 'tiny',
  hug: 'tiny',
  music: 'tiny',
  hidden: 'gems',
  hiddengems: 'gems',
  underrated: 'gems',
  tastetest: 'taste',
  twins: 'taste',
  reply: 'replies',
  comments: 'replies',
  features: 'app',
  awards: 'poll',
  wrapped: 'year',
}

/** A known campaign, 'other' for any other word, or null for nothing. */
export function normaliseCampaign(raw: unknown): Campaign | null {
  if (typeof raw !== 'string') return null
  const word = raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24)
  if (!word) return null
  if ((CAMPAIGNS as readonly string[]).includes(word)) return word as Campaign
  return CAMPAIGN_ALIASES[word] || 'other'
}

/** The campaign named in a page's query string, if any. */
export function campaignFromSearch(search: string): Campaign | null {
  try {
    return normaliseCampaign(new URLSearchParams(search).get('utm_campaign'))
  } catch {
    return null
  }
}

/** Only accounts this new can have a source recorded, so it's always the link they joined from. */
export const SOURCE_WINDOW_MS = 30 * 60 * 1000
