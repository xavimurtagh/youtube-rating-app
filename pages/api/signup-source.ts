import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../lib/prisma'
import { getUser } from '../../lib/auth'
import { enforceRateLimit } from '../../lib/rateLimit'
import { normaliseCampaign, normaliseSource, SOURCE_WINDOW_MS } from '../../lib/source'

/**
 * Records which tagged link a brand-new member joined from, and which series
 * of posts it was in when the link says (see lib/source.ts).
 * Only once, only in an account's first half hour, and only one of a fixed set
 * of words, so it can't be used to store anything else.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `signup-source:${me.id}`, limit: 5, windowMs: 60_000 }))) return

  const source = normaliseSource(req.body?.source)
  if (!source) return res.status(400).json({ error: 'Missing source' })
  const campaign = normaliseCampaign(req.body?.campaign)

  try {
    const { count } = await prisma.user.updateMany({
      where: { id: me.id, signupSource: null, createdAt: { gt: new Date(Date.now() - SOURCE_WINDOW_MS) } },
      data: { signupSource: source, signupCampaign: campaign },
    })
    return res.status(200).json({ recorded: count === 1 })
  } catch (error) {
    console.error('signup-source failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }
}
