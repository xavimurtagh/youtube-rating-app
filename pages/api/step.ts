import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../lib/prisma'
import { clientIp, enforceRateLimit } from '../../lib/rateLimit'
import { normaliseSource } from '../../lib/source'
import { isRobot, isStep, stepKey } from '../../lib/steps'

/**
 * Adds one to today's tally for a step (lib/steps.ts). Only our own words for
 * the step and the source are accepted, so nothing else can be stored, and
 * nothing about the visitor is.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!(await enforceRateLimit(req, res, { id: `step:${clientIp(req)}`, limit: 30, windowMs: 60_000 }))) return

  const step = req.body?.step
  if (!isStep(step)) return res.status(400).json({ error: 'Unknown step' })
  if (isRobot(String(req.headers['user-agent'] || ''))) return res.status(204).end()
  const key = stepKey(step, normaliseSource(req.body?.source) || 'direct')

  try {
    await prisma.usageCounter.upsert({ where: { key }, create: { key, count: 1 }, update: { count: { increment: 1 } } })
    return res.status(204).end()
  } catch (error) {
    console.error('step failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }
}
