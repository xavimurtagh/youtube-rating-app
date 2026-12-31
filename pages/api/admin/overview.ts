import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../../lib/prisma'
import { getUser } from '../../../lib/auth'
import { isAdmin } from '../../../lib/admin'
import { enforceRateLimit, sharedLimitsStatus } from '../../../lib/rateLimit'
import { turnstileStatus } from '../../../lib/human'
import { STEP_DAYS, isStepKey, stepTable } from '../../../lib/steps'
import { emailCounts } from '../../../lib/emailStore'
import { mailMissing } from '../../../lib/mailer'
import { FIRST_WEEKS_DAYS, firstWeeks } from '../../../lib/firstWeeks'

/**
 * For admins: how far visitors get, new members by day and by where they came
 * from, and a few totals. Nothing here names a member.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me || !isAdmin(me)) return res.status(404).json({ error: 'Not found' })
  if (!(await enforceRateLimit(req, res, { id: `admin-overview:${me.id}`, limit: 30, windowMs: 60_000 }))) return

  try {
    const since = new Date(Date.now() - STEP_DAYS * 864e5)
    const newcomers = { createdAt: { gte: new Date(Date.now() - FIRST_WEEKS_DAYS * 864e5) } }
    const [limits, turnstile, joined, members, ratingsWeek, lists, fives, nominations, recent, theirRatings, steps, emails] = await Promise.all([
      sharedLimitsStatus(),
      turnstileStatus(),
      prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, signupSource: true, signupCampaign: true }, take: 20000 }),
      prisma.user.count(),
      prisma.rating.count({ where: { ratedAt: { gte: new Date(Date.now() - 7 * 864e5) } } }),
      prisma.list.count(),
      prisma.topPick.groupBy({ by: ['userId'], _count: true }).then((rows) => rows.length),
      prisma.pollNomination.count(),
      prisma.user.findMany({ where: newcomers, select: { id: true, createdAt: true }, take: 20000 }),
      prisma.rating.findMany({ where: { user: newcomers }, select: { userId: true, ratedAt: true }, take: 200000 }),
      prisma.usageCounter.findMany({ where: { key: isStepKey }, select: { key: true, count: true } }),
      // Null until `npx prisma db push` has made the tables.
      emailCounts().catch(() => null),
    ])

    const days = new Map<string, number>()
    for (let i = 13; i >= 0; i--) days.set(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), 0)
    const sources = new Map<string, number>()
    const campaigns = new Map<string, number>()
    for (const u of joined) {
      const day = u.createdAt.toISOString().slice(0, 10)
      if (days.has(day)) days.set(day, (days.get(day) || 0) + 1)
      const s = u.signupSource || 'untagged'
      sources.set(s, (sources.get(s) || 0) + 1)
      if (u.signupCampaign) campaigns.set(u.signupCampaign, (campaigns.get(u.signupCampaign) || 0) + 1)
    }

    return res.status(200).json({
      byDay: [...days].map(([day, count]) => ({ day, count })),
      bySource: [...sources].map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count),
      byCampaign: [...campaigns].map(([campaign, count]) => ({ campaign, count })).sort((a, b) => b.count - a.count),
      joined30: joined.length,
      steps: stepTable(steps, sources),
      firstWeeks: firstWeeks(recent, theirRatings),
      totals: { members, ratingsWeek, lists, fives, nominations },
      emails: { missing: mailMissing(), counts: emails },
      // Names and yes/no only: no values, so nothing secret reaches the page.
      setup: {
        sharedLimits: limits,
        turnstile,
        host: req.headers.host || null,
        cron: !!process.env.CRON_SECRET,
        siteUrl: process.env.NEXTAUTH_URL || null,
      },
    })
  } catch (error) {
    console.error('admin overview failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }
}
