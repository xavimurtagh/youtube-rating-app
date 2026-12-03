import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../../lib/prisma'
import { getUser } from '../../../lib/auth'
import { enforceRateLimit, clientIp } from '../../../lib/rateLimit'
import { parseFiveInput } from '../../../lib/five'
import { loadFive, saveFive } from '../../../lib/fiveStore'

/**
 * GET ?user=me|<id>  someone's five (another member's only if their profile is public)
 * PUT                 replace your own five: { videos: [{ videoId, note }], creators: [...] }
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const me = await getUser(req, res)

  if (req.method === 'GET') {
    if (!(await enforceRateLimit(req, res, { id: `five-read:${me?.id || clientIp(req)}`, limit: 120, windowMs: 60_000 }))) return
    const wanted = typeof req.query.user === 'string' ? req.query.user.slice(0, 64) : 'me'
    try {
      if (wanted === 'me' || (me && wanted === me.id)) {
        if (!me) return res.status(401).json({ error: 'Unauthorized' })
        return res.status(200).json({ ...(await loadFive(me)), mine: true })
      }
      const owner = await prisma.user.findUnique({ where: { id: wanted }, select: { id: true, name: true, publicProfile: true } })
      if (!owner || !owner.publicProfile) return res.status(404).json({ error: 'Not found' })
      return res.status(200).json({ ...(await loadFive(owner)), mine: false })
    } catch (error) {
      console.error('five read failed:', error)
      return res.status(500).json({ error: 'Something went wrong' })
    }
  }

  if (req.method === 'PUT') {
    if (!me) return res.status(401).json({ error: 'Unauthorized' })
    if (!(await enforceRateLimit(req, res, { id: `five-write:${me.id}`, limit: 40, windowMs: 60_000 }))) return
    const parsed = parseFiveInput(req.body)
    if (!parsed.ok || !parsed.value) return res.status(400).json({ error: parsed.error })
    try {
      const saved = await saveFive(me.id, parsed.value)
      if (!saved.ok) return res.status(saved.status || 400).json({ error: saved.error })
      return res.status(200).json({ ...(await loadFive(me)), mine: true })
    } catch (error) {
      console.error('five save failed:', error)
      return res.status(500).json({ error: 'Something went wrong' })
    }
  }

  res.setHeader('Allow', 'GET, PUT')
  return res.status(405).json({ error: 'Method not allowed' })
}
