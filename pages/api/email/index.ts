import type { NextApiRequest, NextApiResponse } from 'next'
import { getUser } from '../../../lib/auth'
import { enforceRateLimit } from '../../../lib/rateLimit'
import { emailPrefs, setEmailPrefs, type EmailPrefs } from '../../../lib/emailStore'
import { mailReady } from '../../../lib/mailer'
import { EMAIL_KINDS } from '../../../lib/email'

/**
 * Which emails a member has asked for: GET, or PUT { poll?, picks? } as true
 * or false. `available` is false until the site can send mail; nothing offers
 * emails before then.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.setHeader('Allow', ['GET', 'PUT'])
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `email:${me.id}`, limit: 60, windowMs: 60_000 }))) return

  const available = mailReady()
  try {
    if (req.method === 'GET') return res.status(200).json({ available, ...(await emailPrefs(me.id)) })

    const wanted: Partial<EmailPrefs> = {}
    for (const kind of EMAIL_KINDS) {
      if (typeof req.body?.[kind] === 'boolean') wanted[kind] = req.body[kind]
    }
    if (Object.keys(wanted).length === 0) return res.status(400).json({ error: 'No valid settings provided' })
    if (!available && Object.values(wanted).includes(true)) return res.status(409).json({ error: 'We can’t send emails yet.' })
    return res.status(200).json({ available, ...(await setEmailPrefs(me.id, wanted)) })
  } catch (error) {
    console.error('Email settings error:', error)
    return res.status(500).json({ error: 'That didn’t save. Try again in a moment.' })
  }
}
