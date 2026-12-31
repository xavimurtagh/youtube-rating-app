import { NextApiRequest, NextApiResponse } from 'next'
import { getUser } from '../../lib/auth'
import { enforceRateLimit } from '../../lib/rateLimit'
import { recommendFor } from '../../lib/recommendStore'
import { pickDay } from '../../lib/picks'
import { picksForDay } from '../../lib/pickStore'
import { UNLOCK } from '../../lib/starters'

/**
 * GET ?day=YYYY-MM-DD (the member's own date): the day's picks, in order. They
 * change each day and stay put within it (lib/picks.ts).
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const me = await getUser(req, res)
    if (!me) {
      return res.status(401).json({ error: 'Unauthorized' })
    }
    if (!(await enforceRateLimit(req, res, { id: `recommendations:${me.id}`, limit: 20, windowMs: 60_000 }))) {
      return
    }

    // Respect the user's own personalization preference.
    if (!me.allowRecommendations) {
      return res.status(200).json({ recommendations: [], personalizationDisabled: true })
    }

    const { ratingCount, ranked } = await recommendFor(me)
    if (ratingCount < UNLOCK) {
      return res.status(400).json({
        error: `Need at least ${UNLOCK} ratings (you have ${ratingCount})`,
        userRatingCount: ratingCount,
      })
    }

    const byId = new Map(ranked.map(r => [r.video.id, r]))
    const today = await picksForDay(me.id, [...byId.keys()], pickDay(req.query.day))
    return res.status(200).json({ recommendations: today.map(id => byId.get(id)) })
  } catch (error) {
    console.error('Recommendations API error:', error)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
