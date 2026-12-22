/**
 * Choosing a day's picks from everything we could suggest. Pure rules, no
 * database: `lib/pickStore.ts` keeps what was chosen. See `test/picks.test.ts`.
 *
 * The picks change each day and stay put within one. A video that has been
 * among a day's leading picks rests for two weeks, so tomorrow brings
 * something else; what sat unseen behind "more picks" can lead the next day.
 */

/** The picks on show without asking for more: the feature and the row under it. */
export const LEAD = 5
/** Everything chosen for a day, including what's behind "more picks". */
export const PICKS_PER_DAY = 12
/** Days a leading pick rests before it can lead again. */
export const REST_DAYS = 14

/** Why a member waved a pick away: they've watched it, or it isn't for them. */
export const PICK_ANSWERS = ['seen', 'no'] as const
export type PickAnswer = (typeof PICK_ANSWERS)[number]

export interface PastPick {
  videoId: string
  /** The last day it was chosen, as YYYY-MM-DD, and its place that day. */
  day: string | null
  place: number
  /** The last day it was one of the leading picks. */
  ledOn: string | null
}

const DAY_MS = 24 * 3600 * 1000
const toDays = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY_MS)

/**
 * The member's own date, so picks turn over at their midnight. The browser
 * sends it; anything that isn't today somewhere in the world is ignored.
 */
export function pickDay(asked: unknown, now: Date = new Date()): string {
  const utc = now.toISOString().slice(0, 10)
  if (typeof asked !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asked)) return utc
  const gap = Math.abs(toDays(asked) - toDays(utc))
  return gap <= 1 ? asked : utc
}

/** Today's date where the reader is, as YYYY-MM-DD. */
export function localDay(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/**
 * The day's picks, in order, as video ids. `ranked` is every candidate, best
 * first, without anything already rated or waved away.
 *
 * Later in the same day, the picks already chosen keep their order, less any
 * the member has dealt with; new ones join only if fewer than LEAD are left.
 */
export function chooseDay(ranked: string[], past: PastPick[], day: string): string[] {
  const possible = new Set(ranked)
  const chosen = past
    .filter((p) => p.day === day && possible.has(p.videoId))
    .sort((a, b) => a.place - b.place)
    .map((p) => p.videoId)
  const startedToday = past.some((p) => p.day === day)
  const want = startedToday ? Math.max(LEAD, chosen.length) : PICKS_PER_DAY
  if (chosen.length >= want) return chosen

  const led = new Map(past.map((p) => [p.videoId, p.ledOn]))
  const taken = new Set(chosen)
  const rest = ranked.filter((id) => !taken.has(id))
  const restedSince = (id: string) => {
    const on = led.get(id)
    return on ? toDays(day) - toDays(on) : Infinity
  }
  const fresh = rest.filter((id) => restedSince(id) >= REST_DAYS)
  // With few candidates, whatever led longest ago comes round first. Array
  // sort is stable, so ties keep their rank.
  const resting = rest.filter((id) => restedSince(id) < REST_DAYS).sort((a, b) => restedSince(b) - restedSince(a))
  return [...chosen, ...fresh, ...resting].slice(0, want)
}
