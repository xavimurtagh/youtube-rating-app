import type { NextApiRequest, NextApiResponse } from 'next'
import { getUser } from '../../lib/auth'
import { enforceRateLimit } from '../../lib/rateLimit'
import { answerPick } from '../../lib/pickStore'
import { PICK_ANSWERS } from '../../lib/picks'
import { cleanVideoId } from '../../utils/videoUtils'

/**
 * Waving a suggestion away.
 *
 * POST    { videoId, answer }: "seen" (watched it) or "no" (not for me). It
 *         isn't suggested again. It doesn't count as a rating, and nobody
 *         else sees it.
 * DELETE  { videoId } takes that back.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    res.setHeader('Allow', ['POST', 'DELETE'])
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `picks:${me.id}`, limit: 60, windowMs: 60_000 }))) return

  const videoId = cleanVideoId(req.body?.videoId)
  if (!videoId) return res.status(400).json({ error: 'Invalid video' })
  const answer = req.method === 'DELETE' ? null : PICK_ANSWERS.find((a) => a === req.body?.answer)
  if (answer === undefined) return res.status(400).json({ error: 'Invalid answer' })

  try {
    if (!(await answerPick(me.id, videoId, answer))) return res.status(404).json({ error: 'We don’t know that video.' })
    return res.status(200).json({ ok: true })
  } catch (error) {
    console.error('Answering a pick failed:', error)
    return res.status(500).json({ error: 'Couldn’t save that. Try again in a moment.' })
  }
}
