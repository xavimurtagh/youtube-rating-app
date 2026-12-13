/**
 * Your year, in ratings: what you thought, not how long you watched.
 *
 * Everything here is built from a member's own ratings and the members'
 * ratings around them: never views, watch time or anything else from
 * YouTube. Client-safe (no database); the API (pages/api/year.ts) gathers the
 * numbers and these functions decide what they say.
 */

export interface YearRating {
  videoId: string
  score: number
  ratedAt: string | Date
  title?: string | null
  channel?: string | null
}

export interface Crowd {
  /** Other members' ratings of the video: how many, and their average. */
  count: number
  average: number
  /** How many members rated it before you did. */
  before: number
}

export interface RaterType {
  key: 'generous' | 'tough' | 'full-range' | 'steady' | 'honest'
  name: string
  line: string
}

/** Which kind of rater you were, from your average and how much of the scale you used. */
export function raterType(scores: number[]): RaterType {
  const n = scores.length
  const mean = n ? scores.reduce((s, x) => s + x, 0) / n : 0
  const spread = n > 1 ? Math.sqrt(scores.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)) : 0
  const used = new Set(scores).size
  if (n >= 8 && used >= 8) return { key: 'full-range', name: 'The full range', line: 'You used the whole scale, one to ten. Your 10s mean something.' }
  if (mean >= 8.2) return { key: 'generous', name: 'The generous one', line: 'You rate what you love, and you loved a lot of it.' }
  if (mean <= 5.8) return { key: 'tough', name: 'The tough crowd', line: 'Hard to impress. When you give a 9, people listen.' }
  if (n >= 5 && spread < 1.2) return { key: 'steady', name: 'The steady hand', line: 'Calm and consistent. Nothing gets a 10 by accident.' }
  return { key: 'honest', name: 'The honest critic', line: 'A bit of everything, and you said so.' }
}

export interface HotTake {
  videoId: string
  title?: string | null
  yours: number
  theirs: number
  count: number
  /** Positive: you liked it more than everyone else did. */
  gap: number
}

/** The video where you and everyone else disagreed most (at least `minCount` other ratings, a gap of 3 or more). */
export function hotTake(ratings: YearRating[], crowd: Map<string, Crowd>, minCount = 3): HotTake | null {
  let best: HotTake | null = null
  for (const r of ratings) {
    const c = crowd.get(r.videoId)
    if (!c || c.count < minCount) continue
    const gap = r.score - c.average
    if (Math.abs(gap) < 3) continue
    if (!best || Math.abs(gap) > Math.abs(best.gap)) {
      best = { videoId: r.videoId, title: r.title, yours: r.score, theirs: Math.round(c.average * 10) / 10, count: c.count, gap }
    }
  }
  return best
}

export interface EarlyCall {
  videoId: string
  title?: string | null
  yours: number
  /** Members who rated it after you. */
  after: number
  average: number
}

/**
 * Videos you loved before most people had found them: you were among the
 * first two, and at least four others have rated it since, mostly well.
 * The best-proven first.
 */
export function earlyCalls(ratings: YearRating[], crowd: Map<string, Crowd>, limit = 3): EarlyCall[] {
  return ratings
    .filter((r) => r.score >= 8)
    .map((r) => ({ r, c: crowd.get(r.videoId) }))
    .filter(({ c }) => c && c.before <= 1 && c.count - c.before >= 4 && c.average >= 7)
    .map(({ r, c }) => ({ videoId: r.videoId, title: r.title, yours: r.score, after: c!.count - c!.before, average: Math.round(c!.average * 10) / 10 }))
    .sort((a, b) => b.after - a.after || b.average - a.average)
    .slice(0, limit)
}

export interface ChannelOfYear {
  channel: string
  count: number
  average: number
}

/** The channel you rated most often (at least twice), best average breaking ties. */
export function channelOfYear(ratings: YearRating[]): ChannelOfYear | null {
  const by = new Map<string, number[]>()
  for (const r of ratings) {
    if (!r.channel) continue
    by.set(r.channel, [...(by.get(r.channel) || []), r.score])
  }
  let best: ChannelOfYear | null = null
  for (const [channel, scores] of by) {
    if (scores.length < 2) continue
    const average = scores.reduce((s, x) => s + x, 0) / scores.length
    if (!best || scores.length > best.count || (scores.length === best.count && average > best.average)) {
      best = { channel, count: scores.length, average: Math.round(average * 10) / 10 }
    }
  }
  return best
}

/** The busiest month for rating, as a month index (0 = January), or null. */
export function busiestMonth(ratings: YearRating[]): { month: number; count: number } | null {
  const counts = new Array(12).fill(0)
  for (const r of ratings) counts[new Date(r.ratedAt).getUTCMonth()] += 1
  const count = Math.max(...counts)
  return count >= 3 ? { month: counts.indexOf(count), count } : null
}

/** Your favourites of the year: every 10, or failing that your highest scores, up to `limit`. */
export function topOfYear(ratings: YearRating[], limit = 5): YearRating[] {
  const sorted = [...ratings].sort((a, b) => b.score - a.score || new Date(a.ratedAt).getTime() - new Date(b.ratedAt).getTime())
  const floor = sorted[0]?.score === 10 ? 10 : 8
  return sorted.filter((r) => r.score >= floor).slice(0, limit)
}

/** The mood you tagged most often, if you tagged any one at least twice. */
export function moodOfYear(moods: string[]): { mood: string; count: number } | null {
  const counts = new Map<string, number>()
  for (const m of moods) counts.set(m, (counts.get(m) || 0) + 1)
  let best: { mood: string; count: number } | null = null
  for (const [mood, count] of counts) if (count >= 2 && (!best || count > best.count)) best = { mood, count }
  return best
}

/** The year's window, in UTC. */
export function yearWindow(year: number): { from: Date; until: Date } {
  return { from: new Date(Date.UTC(year, 0, 1)), until: new Date(Date.UTC(year + 1, 0, 1)) }
}

/** Which years can be asked for: from the site's first year to this one. */
export function cleanYear(input: unknown, now: Date = new Date()): number {
  const y = Number.parseInt(String(input ?? ''), 10)
  const current = now.getUTCFullYear()
  return Number.isFinite(y) && y >= 2024 && y <= current ? y : current
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
