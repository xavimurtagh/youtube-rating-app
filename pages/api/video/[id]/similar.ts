import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../../../lib/prisma'
import { getUser } from '../../../../lib/auth'
import { enforceRateLimit } from '../../../../lib/rateLimit'
import { LOVED, rankSimilar, similarReason } from '../../../../lib/similar'
import { answeredIds } from '../../../../lib/pickStore'
import { cleanVideoId } from '../../../../utils/videoUtils'

/**
 * GET: videos like this one, for a signed-in member who loved it. First what
 * the people who loved it also loved (members who allow their ratings to shape
 * picks; nobody is named), then more from the same channel. Leaves out what
 * the member has already rated or waved away.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `similar:${me.id}`, limit: 30, windowMs: 60_000 }))) return
  const id = cleanVideoId(req.query.id)
  if (!id) return res.status(400).json({ error: 'Invalid video' })

  try {
    const [fans, mine, video, answered] = await Promise.all([
      prisma.rating.findMany({
        where: { videoId: id, score: { gte: LOVED }, userId: { not: me.id }, user: { allowRecommendations: true } },
        select: { userId: true },
        take: 500,
      }),
      prisma.rating.findMany({ where: { userId: me.id }, select: { videoId: true } }),
      prisma.video.findUnique({ where: { id }, select: { channel: true, channelId: true } }),
      answeredIds(me.id),
    ])
    const exclude = new Set([id, ...mine.map((m) => m.videoId), ...answered])

    const theirs = fans.length
      ? await prisma.rating.findMany({
          where: { userId: { in: fans.map((f) => f.userId) }, score: { gte: LOVED }, videoId: { notIn: [...exclude] } },
          select: { userId: true, videoId: true, score: true },
          take: 5000,
        })
      : []
    // With only a handful of members, one person in common is still a signal.
    const ranked = rankSimilar(theirs, { exclude, minFans: fans.length >= 10 ? 2 : 1, limit: 6 })

    const fromFans = ranked.length
      ? await prisma.video.findMany({ where: { id: { in: ranked.map((s) => s.videoId) }, available: true }, select: { id: true, title: true, channel: true, duration: true } })
      : []
    const byId = new Map(fromFans.map((v) => [v.id, v]))
    const items = ranked
      .filter((s) => byId.has(s.videoId))
      .map((s) => ({ ...byId.get(s.videoId)!, reason: similarReason(s.fans) }))

    // Topped up with more from the same channel, best-rated here first.
    if (items.length < 6 && video && video.channel) {
      const taken = new Set([...exclude, ...items.map((i) => i.id)])
      const same = await prisma.video.findMany({
        where: {
          available: true,
          id: { notIn: [...taken] },
          ...(video.channelId ? { channelId: video.channelId } : { channel: video.channel }),
        },
        orderBy: { ratings: { _count: 'desc' } },
        select: { id: true, title: true, channel: true, duration: true },
        take: 6 - items.length,
      })
      for (const v of same) items.push({ ...v, reason: `More from ${v.channel}` })
    }

    return res.status(200).json({ items })
  } catch (error) {
    console.error('similar failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }
}
