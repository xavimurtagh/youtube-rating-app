/**
 * How far visitors get before they join: a tally for each step, each day and
 * each place they came from, and nothing about who. Client-safe; counting in
 * the browser is in `stepCount.js`.
 */
import { appBrowser } from './appBrowser'
import { normaliseSource, sourceFromSearch } from './source'
import type { Source } from './source'

export const STEPS = [
  'came', // Opened any page, signed out.
  'rated', // Rated one.
  'five', // Rated enough for picks.
  'signin', // Tapped a sign-in button.
  'inapp', // Tapped it inside an app, where Google refuses, and was pointed to a real browser.
  'sent', // Sent a link to their room.
  'visited', // Opened a friend's.
  'matched', // Saw how alike they are.
  'returned', // Sent the result back.
] as const

export type Step = (typeof STEPS)[number]

/** How long the tallies are kept, and how many days the admin page adds up. */
export const STEP_DAYS = 30

export const isStep = (raw: unknown): raw is Step => (STEPS as readonly unknown[]).includes(raw)

/** Crawlers and link previews that run a page's scripts. */
export const isRobot = (userAgent: string) => /bot|crawl|spider|preview|externalhit|headless|lighthouse/i.test(userAgent || '')

const HOSTS: [RegExp, Source][] = [
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)threads\.(net|com)$/, 'threads'],
  [/(^|\.)(facebook\.com|fb\.me|messenger\.com)$/, 'facebook'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/(^|\.)bsky\.app$/, 'bluesky'],
  [/(^|\.)discord(app)?\.com$/, 'discord'],
  [/(^|\.)(x|twitter)\.com$|^t\.co$/, 'x'],
  [/(^|\.)whatsapp\.com$/, 'whatsapp'],
  [/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|ecosia\.org|search\.yahoo\.com)$/, 'search'],
]

/** An app's name for itself in a link's address: com.reddit.frontpage, say. */
const ANDROID_APPS: Record<string, Source> = {
  'com.instagram.android': 'instagram',
  'com.facebook.katana': 'facebook',
  'com.reddit.frontpage': 'reddit',
  'com.google.android.googlequicksearchbox': 'search',
}

function sourceFromReferrer(referrer: string, host: string): Source | null {
  try {
    const url = new URL(referrer)
    if (url.host === host) return null
    if (url.protocol === 'android-app:') return ANDROID_APPS[url.host] || 'other'
    return HOSTS.find(([re]) => re.test(url.hostname))?.[1] || 'other'
  } catch {
    return null
  }
}

/**
 * Where a visit came from. The link's own tag is believed first. Then the app
 * it was opened in, before the page it says it came from: Instagram's and
 * Facebook's links can pass through each other's addresses, but the apps name
 * themselves.
 */
export function visitSource(at: { search: string; pathname: string; referrer: string; host: string; userAgent: string }): Source {
  const tagged = sourceFromSearch(at.search)
  if (tagged) return tagged
  if (at.pathname === '/visit') return 'friend'
  const app = appBrowser(at.userAgent)
  if (app && app !== 'this app') return normaliseSource(app)!
  return sourceFromReferrer(at.referrer, at.host) || (app ? 'other' : 'direct')
}

const PREFIX = 'step:'

/** The row a tally is kept in. */
export const stepKey = (step: Step, source: Source, now: Date = new Date()) => `${PREFIX}${now.toISOString().slice(0, 10)}:${step}:${source}`

export const isStepKey = { startsWith: PREFIX }

export interface StepRow {
  source: string
  came: number
  rated: number
  five: number
  signin: number
  joined: number
}

/** The admin page's table, busiest source first, and the totals that go under it. */
export function stepTable(counters: { key: string; count: number }[], joined: Map<string, number>, now: Date = new Date()) {
  const since = new Date(now.getTime() - STEP_DAYS * 864e5).toISOString().slice(0, 10)
  const rows = new Map<string, StepRow>()
  const row = (source: string) => {
    if (!rows.has(source)) rows.set(source, { source, came: 0, rated: 0, five: 0, signin: 0, joined: joined.get(source) || 0 })
    return rows.get(source)!
  }
  const rooms = { sent: 0, visited: 0, matched: 0, returned: 0 }
  let inapp = 0
  let started: string | null = null
  for (const { key, count } of counters) {
    const [, day, step, source] = key.split(':')
    if (!isStep(step) || day <= since) continue
    if (!started || day < started) started = day
    if (step === 'inapp') inapp += count
    else if (step in rooms) rooms[step as keyof typeof rooms] += count
    else row(source)[step as 'came' | 'rated' | 'five' | 'signin'] += count
  }
  return { started, bySource: [...rows.values()].sort((a, b) => b.came - a.came || b.rated - a.rated), inapp, rooms }
}
