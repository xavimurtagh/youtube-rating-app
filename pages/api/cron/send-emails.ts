import type { NextApiRequest, NextApiResponse } from 'next'
import { sendDue } from '../../../lib/emailStore'

// Vercel runs this once a day, late in the afternoon (see vercel.json), with
// `Authorization: Bearer $CRON_SECRET`.
export const config = { maxDuration: 60 }

/** Sends the day's emails: poll news, and on Fridays the weekend's picks (lib/emailStore.ts). */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  return res.status(200).json(await sendDue())
}
