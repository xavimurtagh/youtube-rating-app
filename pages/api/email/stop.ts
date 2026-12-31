import type { NextApiRequest, NextApiResponse } from 'next'
import { clientIp, enforceRateLimit } from '../../../lib/rateLimit'
import { stopEmails } from '../../../lib/emailStore'
import { readStopToken } from '../../../lib/mailer'

/**
 * POST ?t=<signed link>: stops the kind of email the link came in. A mail
 * app's own Unsubscribe button posts here with no session and no Origin
 * (RFC 8058), so the signature is what's checked. Our page
 * (pages/stop-emails.js) can add { all: true } to stop every kind.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Never on a GET: mail scanners open the links in a message.
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const link = readStopToken(req.query.t)
  // Good links are limited each on their own: a mail service posts many people's from one address.
  const id = link ? `email-stop:${link.userId}` : `email-stop:ip:${clientIp(req)}`
  if (!(await enforceRateLimit(req, res, { id, limit: 20, windowMs: 60_000 }))) return
  if (!link) return res.status(400).json({ error: 'That link isn’t complete. Try it again from the email.' })
  try {
    await stopEmails(link.userId, req.body?.all === true ? 'all' : link.kind)
    return res.status(200).json({ ok: true })
  } catch (error) {
    console.error('Stopping emails failed:', error)
    return res.status(500).json({ error: 'That didn’t work. Try again in a moment.' })
  }
}
