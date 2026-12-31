/**
 * The emails we send, and when. Pure rules, client-safe: the words are in
 * `lib/emailTemplates.ts`, sending in `lib/mailer.ts`, and who gets what in
 * `lib/emailStore.ts`. Every email is off until a member turns it on.
 */

export const EMAIL_KINDS = ['poll', 'picks'] as const
export type EmailKind = (typeof EMAIL_KINDS)[number]

export const isEmailKind = (raw: unknown): raw is EmailKind => EMAIL_KINDS.includes(raw as EmailKind)

/** What each is called, mid-sentence: "Stop weekly picks?" */
export const KIND_WORDS: Record<EmailKind, string> = { poll: 'poll news', picks: 'weekly picks' }

/** How many picks go in the weekly email. */
export const PICKS_IN_EMAIL = 3
/** Notes of what was sent are kept this long. */
export const SENT_KEEP_DAYS = 180

const DAY_MS = 864e5
const t = (d: string | Date) => new Date(d).getTime()

/**
 * The weekend this is, named by its Friday (2027-01-08), or null on other
 * days. Picks go on Friday; whoever the day's limit left out gets theirs on
 * Saturday or Sunday.
 */
export function picksWeekend(now: Date): string | null {
  const since = (now.getUTCDay() + 7 - 5) % 7
  return since <= 2 ? new Date(now.getTime() - since * DAY_MS).toISOString().slice(0, 10) : null
}

export type PollNews = 'seconded' | 'voting' | 'results'

/** How long after voting opens, or the results are out, it's still news. */
const VOTING_NEWS_DAYS = 10
const RESULTS_NEWS_DAYS = 14

/** What there is to tell people about a poll at the moment, if anything. */
export function pollNews(
  poll: { opensAt: string | Date; votingAt: string | Date; closesAt: string | Date; publishedAt: string | Date },
  now: Date
): PollNews | null {
  const n = now.getTime()
  if (n >= t(poll.opensAt) && n < t(poll.votingAt)) return 'seconded'
  if (n >= t(poll.votingAt) && n < Math.min(t(poll.closesAt), t(poll.votingAt) + VOTING_NEWS_DAYS * DAY_MS)) return 'voting'
  if (n >= t(poll.publishedAt) && n < t(poll.publishedAt) + RESULTS_NEWS_DAYS * DAY_MS) return 'results'
  return null
}

/** What's written down once an email has gone, so it never goes twice. */
export const sentKey = {
  picks: (weekend: string) => `picks:${weekend}`,
  voting: (slug: string) => `poll:${slug}:voting`,
  results: (slug: string) => `poll:${slug}:results`,
  seconded: (entryId: string) => `seconded:${entryId}`,
}

interface Nominated {
  id: string
  nominations: { userId: string; createdAt: string | Date }[]
}

/**
 * The nominations this member made that someone else has since put on the
 * ballot. Not the ones they completed themselves (they were told on the page),
 * nor anything from before they asked for emails.
 */
export function secondedSince<T extends Nominated>(entries: T[], userId: string, since: Date, needed: number): T[] {
  return entries.filter((e) => {
    const inOrder = [...e.nominations].sort((a, b) => t(a.createdAt) - t(b.createdAt))
    const deciding = inOrder[needed - 1]
    if (!deciding || t(deciding.createdAt) < since.getTime()) return false
    return inOrder.slice(0, needed - 1).some((n) => n.userId === userId)
  })
}
