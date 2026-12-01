import type { NextApiRequest, NextApiResponse } from 'next'
import { enforceRateLimit, clientIp } from '../../../../lib/rateLimit'
import { pollConfig, pollName } from '../../../../lib/polls'
import { pollCalendar } from '../../../../lib/calendar'
import { siteOrigin } from '../../../../lib/site'
import { BRAND } from '../../../../lib/brand'

/** GET: the poll's dates as a calendar file (.ics), with reminders on the day. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!(await enforceRateLimit(req, res, { id: `poll-calendar:${clientIp(req)}`, limit: 30, windowMs: 60_000 }))) return
  const poll = pollConfig(typeof req.query.slug === 'string' ? req.query.slug : '')
  if (!poll) return res.status(404).json({ error: 'Not found' })

  const body = pollCalendar(poll, { name: pollName(BRAND.name), origin: siteOrigin(req) })
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${poll.slug}-poll-dates.ics"`)
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600')
  return res.status(200).send(body)
}
