/**
 * How newcomers get on, for the admin page: who gets as far as their picks, and
 * who's still rating a week later. Worked out from joining and rating dates
 * we already keep; nothing extra is recorded. Pure, see `test/firstWeeks.test.ts`.
 */
import { UNLOCK } from './starters'

const DAY = 864e5
/** Members who joined this recently count towards "got their picks". */
export const RECENT_DAYS = 30
/** Rating again from a week after joining, and within two, counts as coming back. */
const BACK_FROM = 7
const BACK_UNTIL = 14

export interface Joined {
  id: string
  createdAt: Date
}

export interface FirstWeeks {
  /** Joined in the last 30 days, and how far they got. */
  joined: number
  rated: number
  unlocked: number
  /** Joined 14 to 44 days ago, so their second week is over, and who rated in it. */
  settled: number
  cameBack: number
}

export function firstWeeks(members: Joined[], ratings: { userId: string; ratedAt: Date }[], now: Date = new Date()): FirstWeeks {
  const byMember = new Map<string, number[]>()
  for (const r of ratings) {
    const list = byMember.get(r.userId)
    if (list) list.push(r.ratedAt.getTime())
    else byMember.set(r.userId, [r.ratedAt.getTime()])
  }
  const out: FirstWeeks = { joined: 0, rated: 0, unlocked: 0, settled: 0, cameBack: 0 }
  for (const m of members) {
    const since = m.createdAt.getTime()
    const age = (now.getTime() - since) / DAY
    const times = byMember.get(m.id) || []
    if (age < RECENT_DAYS) {
      out.joined++
      if (times.length > 0) out.rated++
      if (times.length >= UNLOCK) out.unlocked++
    }
    if (age >= BACK_UNTIL && age < BACK_UNTIL + RECENT_DAYS) {
      out.settled++
      if (times.some((t) => t >= since + BACK_FROM * DAY && t < since + BACK_UNTIL * DAY)) out.cameBack++
    }
  }
  return out
}

/** The furthest back `firstWeeks` needs members from. */
export const FIRST_WEEKS_DAYS = BACK_UNTIL + RECENT_DAYS
