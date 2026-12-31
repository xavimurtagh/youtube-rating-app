import { randomUUID } from 'crypto'
import type { NextApiRequest, NextApiResponse } from 'next'
import { getUser } from '../../../lib/auth'
import { isAdmin } from '../../../lib/admin'
import { enforceRateLimit } from '../../../lib/rateLimit'
import { SAMPLES, sampleMail, type Sample } from '../../../lib/emailSamples'
import { mailPostal, sendLetters, stopPage, stopToken } from '../../../lib/mailer'
import { siteOrigin } from '../../../lib/site'

/**
 * For admins. GET ?show=voting: that email as a page, with made-up videos.
 * POST: sends one of each to the admin's own address, to check the mail
 * service and the domain are set up. It can't send to anyone else.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST'])
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me || !isAdmin(me)) return res.status(404).json({ error: 'Not found' })
  const sending = req.method === 'POST'
  if (!(await enforceRateLimit(req, res, { id: `admin-emails:${sending ? 'send' : 'show'}:${me.id}`, limit: sending ? 5 : 60, windowMs: sending ? 3600_000 : 60_000 }))) return

  const origin = siteOrigin(req)
  const letter = (sample: Sample) => {
    const token = stopToken(me.id, sample === 'picks' ? 'picks' : 'poll')
    return { to: me.email, token, mail: sampleMail(sample, me.name, { origin, stopUrl: stopPage(origin, token), postal: mailPostal() }) }
  }

  if (!sending) {
    const sample = SAMPLES.find((s) => s === req.query.show)
    if (!sample) return res.status(404).json({ error: 'Not found' })
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    return res.status(200).send(letter(sample).mail.html)
  }
  const result = await sendLetters(SAMPLES.map(letter), origin, randomUUID())
  return res.status(200).json({ outcome: result.outcome, problem: result.problem || null })
}
