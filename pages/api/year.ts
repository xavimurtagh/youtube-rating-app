import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../lib/prisma'
import { getUser } from '../../lib/auth'
import { enforceRateLimit } from '../../lib/rateLimit'
import { pearson } from '../../lib/recommend'
import {
  busiestMonth,
  channelOfYear,
  cleanYear,
  earlyCalls,
  hotTake,
  moodOfYear,
  raterType,
  topOfYear,
  yearWindow,
  type Crowd,
  type YearRating,
} from '../../lib/year'

/**
 * GET ?year=2026: the signed-in member's year in ratings. Only their own
 * ratings and moods, and members' ratings as a crowd (never named), except a
 * taste twin, who is named only if their profile is public and findable and
 * they let their ratings shape picks.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `year:${me.id}`, limit: 20, windowMs: 60_000 }))) return

  const year = cleanYear(req.query.year)
  const { from, until } = yearWindow(year)

  try {
    const rows = await prisma.rating.findMany({
      where: { userId: me.id, ratedAt: { gte: from, lt: until } },
      select: { videoId: true, score: true, ratedAt: true, video: { select: { title: true, channel: true, available: true } } },
      orderBy: { ratedAt: 'asc' },
    })
    const ratings: YearRating[] = rows
      .filter((r) => r.video?.available !== false)
      .map((r) => ({ videoId: r.videoId, score: r.score, ratedAt: r.ratedAt, title: r.video?.title, channel: r.video?.channel }))
    const ids = ratings.map((r) => r.videoId)
    const myAt = new Map(rows.map((r) => [r.videoId, r.ratedAt.getTime()]))

    const [others, moods, nominations] = await Promise.all([
      ids.length
        ? prisma.rating.findMany({
            where: { videoId: { in: ids }, userId: { not: me.id } },
            select: { userId: true, videoId: true, score: true, ratedAt: true },
            take: 20000,
          })
        : Promise.resolve([]),
      prisma.moodTag.findMany({ where: { userId: me.id, createdAt: { gte: from, lt: until } }, select: { mood: true } }),
      prisma.pollNomination.count({ where: { userId: me.id, entry: { category: { poll: { year } } } } }),
    ])

    // The crowd around each video: how many others, their average, how many got there first.
    const crowd = new Map<string, Crowd>()
    for (const o of others) {
      const c = crowd.get(o.videoId) || { count: 0, average: 0, before: 0 }
      c.average = (c.average * c.count + o.score) / (c.count + 1)
      c.count += 1
      if (o.ratedAt.getTime() < (myAt.get(o.videoId) ?? 0)) c.before += 1
      crowd.set(o.videoId, c)
    }

    const twin = await tasteTwin(ratings, others)
    const scores = ratings.map((r) => r.score)
    const average = scores.length ? Math.round((scores.reduce((s, x) => s + x, 0) / scores.length) * 10) / 10 : null
    const distribution: Record<number, number> = {}
    for (const s of scores) distribution[s] = (distribution[s] || 0) + 1

    return res.status(200).json({
      year,
      count: ratings.length,
      average,
      distribution,
      type: ratings.length >= 3 ? raterType(scores) : null,
      top: topOfYear(ratings).map(({ videoId, title, channel, score }) => ({ videoId, title, channel, score })),
      hotTake: hotTake(ratings, crowd),
      early: earlyCalls(ratings, crowd),
      channel: channelOfYear(ratings),
      month: busiestMonth(ratings),
      mood: moodOfYear(moods.map((m) => m.mood)),
      twin,
      nominations,
    })
  } catch (error) {
    console.error('year failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }
}

/** The member whose ratings this year moved most like yours, if they can be named. */
async function tasteTwin(mine: YearRating[], others: { userId: string; videoId: string; score: number }[]) {
  const myScore = new Map(mine.map((r) => [r.videoId, r.score]))
  const byUser = new Map<string, { a: number[]; b: number[] }>()
  for (const o of others) {
    const s = myScore.get(o.videoId)
    if (s == null) continue
    const u = byUser.get(o.userId) || { a: [], b: [] }
    u.a.push(s)
    u.b.push(o.score)
    byUser.set(o.userId, u)
  }
  const ranked = [...byUser.entries()]
    .filter(([, u]) => u.a.length >= 4)
    .map(([userId, u]) => ({ userId, common: u.a.length, r: pearson(u.a, u.b) }))
    .filter((x) => x.r >= 0.5)
    .sort((x, y) => y.r * Math.min(y.common, 20) - x.r * Math.min(x.common, 20))
    .slice(0, 10)
  if (!ranked.length) return null
  const people = await prisma.user.findMany({
    where: { id: { in: ranked.map((x) => x.userId) }, publicProfile: true, discoverable: true, allowRecommendations: true },
    select: { id: true, name: true, avatar: true },
  })
  const byId = new Map(people.map((p) => [p.id, p]))
  const best = ranked.find((x) => byId.has(x.userId))
  if (!best) return null
  const p = byId.get(best.userId)!
  return { id: p.id, name: p.name, avatar: p.avatar, match: Math.round(best.r * 100), common: best.common }
}
