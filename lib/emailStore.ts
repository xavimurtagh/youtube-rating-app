import { randomUUID } from 'crypto'
import { prisma } from './prisma'
import {
  PICKS_IN_EMAIL,
  SENT_KEEP_DAYS,
  picksWeekend,
  pollNews,
  secondedSince,
  sentKey,
  type EmailKind,
} from './email'
import { picksMail, resultsMail, secondedMail, votingMail, type Mail, type MailContext } from './emailTemplates'
import { BATCH_MAX, mailDaily, mailPostal, mailReady, sendLetters, stopPage, stopToken } from './mailer'
import { peekDay } from './pickStore'
import { POLLS, POLL_RULES, pollDay } from './polls'
import { entriesWithCounts, loadPoll, provisionalBallot, settlePolls, type LoadedPoll } from './pollStore'
import { resultsView } from './pollView'
import { recommendFor } from './recommendStore'
import { siteOrigin } from './site'
import { UNLOCK } from './starters'

/** The database side of emails: who has asked for what, and the daily run. */

// ---------- what a member has asked for ----------------------------------------

export type EmailPrefs = Record<EmailKind, boolean>

const FIELD = { poll: 'pollSince', picks: 'picksSince' } as const

export async function emailPrefs(userId: string): Promise<EmailPrefs> {
  const row = await prisma.emailPreference.findUnique({ where: { userId } })
  return { poll: !!row?.pollSince, picks: !!row?.picksSince }
}

export async function setEmailPrefs(userId: string, wanted: Partial<EmailPrefs>, now: Date = new Date()): Promise<EmailPrefs> {
  const row = await prisma.emailPreference.findUnique({ where: { userId } })
  const data: { pollSince?: Date | null; picksSince?: Date | null } = {}
  for (const kind of ['poll', 'picks'] as const) {
    const on = wanted[kind]
    // Asking again keeps the date they first asked.
    if (on !== undefined) data[FIELD[kind]] = on ? row?.[FIELD[kind]] || now : null
  }
  const saved = await prisma.emailPreference.upsert({ where: { userId }, create: { userId, ...data }, update: data })
  return { poll: !!saved.pollSince, picks: !!saved.picksSince }
}

/** From a link in an email: works without signing in, and for an account that's gone. */
export async function stopEmails(userId: string, kind: EmailKind | 'all'): Promise<void> {
  const data = kind === 'all' ? { pollSince: null, picksSince: null } : { [FIELD[kind]]: null }
  await prisma.emailPreference.updateMany({ where: { userId }, data })
}

/** For the admin page: how many want each, and how many went this week. */
export async function emailCounts(now: Date = new Date()) {
  const [poll, picks, sentWeek] = await Promise.all([
    prisma.emailPreference.count({ where: { pollSince: { not: null } } }),
    prisma.emailPreference.count({ where: { picksSince: { not: null } } }),
    prisma.emailSent.count({ where: { sentAt: { gte: new Date(now.getTime() - 7 * 864e5) } } }),
  ])
  return { poll, picks, sentWeek }
}

// ---------- the daily run ------------------------------------------------------

interface Draft {
  userId: string
  to: string
  kind: EmailKind
  /** What to write down as sent (lib/email.ts sentKey). */
  keys: string[]
  mail: Mail
}

/** One run's allowance, clock and tally, shared by everything it sends. */
interface Run {
  origin: string
  now: Date
  left: number
  until: number
  sent: number
  problems: string[]
}

const over = (run: Run) => run.left <= 0 || Date.now() > run.until

const contextFor = (origin: string, userId: string, kind: EmailKind): MailContext => ({
  origin,
  stopUrl: stopPage(origin, stopToken(userId, kind)),
  postal: mailPostal(),
})

const forget = (drafts: Draft[]) =>
  prisma.emailSent.deleteMany({ where: { OR: drafts.map((d) => ({ userId: d.userId, key: { in: d.keys } })) } })

/**
 * Sends some drafts, writing each down first: if two runs overlap, only the
 * one that wrote it sends it. What the service refuses is crossed out again,
 * for tomorrow. What may or may not have gone stays written down.
 */
async function deliver(run: Run, drafts: Draft[]): Promise<void> {
  for (let i = 0; i < drafts.length && !over(run); ) {
    const batch = drafts.slice(i, i + Math.min(BATCH_MAX, run.left))
    i += batch.length
    const claimed = await prisma.emailSent.createManyAndReturn({
      data: batch.flatMap((d) => d.keys.map((key) => ({ userId: d.userId, key }))),
      skipDuplicates: true,
      select: { userId: true, key: true },
    })
    const ours = new Set(claimed.map((c) => `${c.userId} ${c.key}`))
    const going = batch.filter((d) => d.keys.every((key) => ours.has(`${d.userId} ${key}`)))
    if (going.length === 0) continue

    const result = await sendLetters(
      going.map((d) => ({ to: d.to, mail: d.mail, token: stopToken(d.userId, d.kind) })),
      run.origin,
      randomUUID()
    )
    if (result.problem) run.problems.push(result.problem)
    if (result.outcome === 'refused') {
      await forget(going)
      // Whatever is wrong is wrong for the rest too.
      run.left = 0
      return
    }
    run.left -= going.length
    run.sent += going.length
  }
}

/** Members who want poll news, asked for it before a moment, and haven't had this piece of it. */
const wantingPollNews = (key: string, before: Date, take: number) =>
  prisma.emailPreference.findMany({
    where: { pollSince: { lt: before }, user: { emailsSent: { none: { key } } } },
    select: { userId: true, user: { select: { email: true, name: true } } },
    orderBy: { pollSince: 'asc' },
    take,
  })

async function sendSeconded(run: Run, poll: LoadedPoll) {
  const entries = await entriesWithCounts(poll)
  const ballot = provisionalBallot(poll, entries)
  const standing = entries.filter((e) => ballot.has(e.id))
  if (standing.length === 0) return
  const nominators = [...new Set(standing.flatMap((e) => e.nominations.map((n) => n.userId)))]
  const keys = standing.map((e) => sentKey.seconded(e.id))
  const people = await prisma.emailPreference.findMany({
    where: { userId: { in: nominators }, pollSince: { not: null } },
    select: { userId: true, pollSince: true, user: { select: { email: true, name: true, emailsSent: { where: { key: { in: keys } }, select: { key: true } } } } },
  })
  const category = new Map(poll.categories.map((c) => [c.id, c.title]))
  const drafts = people.flatMap((p): Draft[] => {
    const had = new Set(p.user.emailsSent.map((s) => s.key))
    const news = secondedSince(standing, p.userId, p.pollSince!, POLL_RULES.nominationsToBallot).filter((e) => !had.has(sentKey.seconded(e.id)))
    if (news.length === 0) return []
    const mail = secondedMail(
      {
        name: p.user.name,
        slug: poll.slug,
        votingDay: pollDay(poll.votingAt),
        videos: news.map((e) => ({ videoId: e.videoId, title: e.video.title, channel: e.video.channel, category: category.get(e.categoryId) || '' })),
      },
      contextFor(run.origin, p.userId, 'poll')
    )
    return [{ userId: p.userId, to: p.user.email, kind: 'poll', keys: news.map((e) => sentKey.seconded(e.id)), mail }]
  })
  await deliver(run, drafts)
}

async function sendVoting(run: Run, poll: LoadedPoll) {
  // The ballot is decided once; without it (or with nothing on it) there's nothing to announce.
  if (!poll.ballotFrozenAt) return
  const entries = (await entriesWithCounts(poll)).filter((e) => !e.removedAt && e.video.available)
  const ballot = entries.filter((e) => e.onBallot)
  if (ballot.length === 0) return
  const key = sentKey.voting(poll.slug)
  const people = await wantingPollNews(key, poll.votingAt, run.left)
  const category = new Map(poll.categories.map((c) => [c.id, c.title]))
  const drafts = people.map((p): Draft => {
    const nominated = new Set(entries.filter((e) => e.nominations.some((n) => n.userId === p.userId)).map((e) => e.videoId))
    const mail = votingMail(
      {
        name: p.user.name,
        slug: poll.slug,
        year: poll.year,
        nominees: ballot.length,
        lastDay: pollDay(poll.closesAt, { lastDay: true }),
        resultsDay: pollDay(poll.publishedAt),
        nominated: nominated.size > 0,
        // By video, not entry: a nominee can end up in the category others chose for it.
        made: ballot
          .filter((e) => nominated.has(e.videoId))
          .map((e) => ({ videoId: e.videoId, title: e.video.title, channel: e.video.channel, category: category.get(e.categoryId) || '' })),
      },
      contextFor(run.origin, p.userId, 'poll')
    )
    return { userId: p.userId, to: p.user.email, kind: 'poll', keys: [key], mail }
  })
  await deliver(run, drafts)
}

async function sendResults(run: Run, poll: LoadedPoll) {
  const view = await resultsView(poll.slug, null, run.now)
  const winners = (view?.ready ? view.categories : []).flatMap((c) => (c.winner?.available ? [{ ...c.winner, category: c.title }] : []))
  if (winners.length === 0) return
  const key = sentKey.results(poll.slug)
  const people = await wantingPollNews(key, poll.publishedAt, run.left)
  const nominations = await prisma.pollNomination.findMany({
    where: { userId: { in: people.map((p) => p.userId) }, entry: { videoId: { in: winners.map((w) => w.videoId) }, category: { pollId: poll.id } } },
    select: { userId: true, entry: { select: { videoId: true } } },
  })
  const drafts = people.map((p): Draft => ({
    userId: p.userId,
    to: p.user.email,
    kind: 'poll',
    keys: [key],
    mail: resultsMail(
      { name: p.user.name, slug: poll.slug, year: poll.year, winners, yours: nominations.filter((n) => n.userId === p.userId).map((n) => n.entry.videoId) },
      contextFor(run.origin, p.userId, 'poll')
    ),
  }))
  await deliver(run, drafts)
}

/** Few at a time: working out someone's picks takes a moment, and the run may have to stop. */
const PICKS_AT_ONCE = 10

async function sendPicks(run: Run, weekend: string) {
  const key = sentKey.picks(weekend)
  const people = await prisma.emailPreference.findMany({
    where: { picksSince: { not: null }, user: { allowRecommendations: true, emailsSent: { none: { key } } } },
    select: { userId: true, user: { select: { email: true, name: true, _count: { select: { ratings: true } } } } },
    orderBy: { picksSince: 'asc' },
    take: 2000,
  })
  const ready = people.filter((p) => p.user._count.ratings >= UNLOCK)
  const day = run.now.toISOString().slice(0, 10)
  for (let i = 0; i < ready.length && !over(run); i += PICKS_AT_ONCE) {
    const drafts = await Promise.all(
      ready.slice(i, i + PICKS_AT_ONCE).map(async (p): Promise<Draft | null> => {
        const { ranked } = await recommendFor({ id: p.userId })
        const byId = new Map(ranked.map((r) => [r.video.id, r]))
        const picks = (await peekDay(p.userId, [...byId.keys()], day)).slice(0, PICKS_IN_EMAIL).map((id) => byId.get(id)!)
        if (picks.length < PICKS_IN_EMAIL) return null
        const mail = picksMail(
          {
            name: p.user.name,
            weekend,
            picks: picks.map((r) => ({ videoId: r.video.id, title: r.video.title, channel: r.video.channel, duration: r.video.duration, rec: r })),
          },
          contextFor(run.origin, p.userId, 'picks')
        )
        return { userId: p.userId, to: p.user.email, kind: 'picks', keys: [key], mail }
      })
    )
    await deliver(run, drafts.filter((d): d is Draft => !!d))
  }
}

/**
 * Sends whatever is due today: poll news first, then the weekend's picks.
 * Safe to run twice, and whatever doesn't fit in the day's allowance or the
 * time given goes tomorrow, if it's still news.
 */
export async function sendDue(now: Date = new Date(), forMs = 40_000) {
  const origin = siteOrigin(null)
  if (!mailReady() || !origin) return { off: true as const }
  const run: Run = { origin, now, left: mailDaily(), until: Date.now() + forMs, sent: 0, problems: [] }

  const steps: [string, () => Promise<void>][] = [
    // Voting may have opened since the morning's job.
    ['settling polls', async () => void (await settlePolls(now))],
    ...POLLS.map((p): [string, () => Promise<void>] => [
      `news of ${p.slug}`,
      async () => {
        const news = pollNews(p, now)
        const poll = news && (await loadPoll(p.slug))
        if (!poll) return
        await { seconded: sendSeconded, voting: sendVoting, results: sendResults }[news](run, poll)
      },
    ]),
    [
      'picks',
      async () => {
        const weekend = picksWeekend(now)
        if (weekend) await sendPicks(run, weekend)
      },
    ],
    [
      'clearing old notes',
      async () => void (await prisma.emailSent.deleteMany({ where: { sentAt: { lt: new Date(now.getTime() - SENT_KEEP_DAYS * 864e5) } } })),
    ],
  ]
  for (const [what, step] of steps) {
    // One failing doesn't stop the rest.
    try {
      await step()
    } catch (error: any) {
      console.error(`Emails: ${what} failed:`, error?.message || error)
      run.problems.push(`${what} failed`)
    }
  }
  if (run.problems.length) console.error('Emails:', run.problems.join(' '))
  return { sent: run.sent, problems: run.problems }
}
