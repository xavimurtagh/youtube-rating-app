import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../lib/prisma'
import { getUser } from '../../lib/auth'
import { clientIp, enforceRateLimit } from '../../lib/rateLimit'
import { cleanOthers, cleanTrial } from '../../lib/starters'
import { starterVideos } from '../../lib/starterStore'

/**
 * GET: the shelf of well-known videos a newcomer can rate. Open to everyone,
 * because people can try it before signing in.
 *
 * POST { ratings: [{ videoId, score }], others }: saves what someone rated
 * before they signed in, all at once: starters, and a few others they rated in a
 * friend's room. A rating the account already has is never replaced.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST'])
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (req.method === 'GET') {
      if (!(await enforceRateLimit(req, res, { id: `starters:ip:${clientIp(req)}`, limit: 60, windowMs: 60_000 }))) return
      return res.status(200).json({ videos: await starterVideos({ fill: true }) })
    }

    const me = await getUser(req, res)
    if (!me) return res.status(401).json({ error: 'Unauthorized' })
    if (!(await enforceRateLimit(req, res, { id: `starters:${me.id}`, limit: 5, windowMs: 60_000 }))) return

    const ratings = [...cleanTrial(req.body?.ratings), ...cleanOthers(req.body?.others)]
    if (ratings.length === 0) return res.status(400).json({ error: 'No ratings to save' })

    // Only videos we hold already, so nothing here asks YouTube or adds a row.
    const held = await prisma.video.findMany({
      where: { id: { in: ratings.map((r) => r.videoId) }, available: true },
      select: { id: true },
    })
    const ok = new Set(held.map((v) => v.id))
    const { count } = await prisma.rating.createMany({
      data: ratings.filter((r) => ok.has(r.videoId)).map((r) => ({ userId: me.id, videoId: r.videoId, score: r.score })),
      skipDuplicates: true,
    })
    return res.status(200).json({ saved: count })
  } catch (error) {
    console.error('Starters API error:', error)
    return res.status(500).json({ error: 'Something went wrong. Try again in a moment.' })
  }
}
