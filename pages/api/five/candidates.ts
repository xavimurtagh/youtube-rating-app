import type { NextApiRequest, NextApiResponse } from 'next'
import { getUser } from '../../../lib/auth'
import { enforceRateLimit } from '../../../lib/rateLimit'
import { fiveCandidates } from '../../../lib/fiveStore'

/** GET: what to choose your five from (your rated videos, and their creators). */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `five-candidates:${me.id}`, limit: 60, windowMs: 60_000 }))) return
  try {
    return res.status(200).json(await fiveCandidates(me.id))
  } catch (error) {
    console.error('five candidates failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }
}
