import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../../lib/prisma'
import { REFRESH_AFTER_DAYS } from '../../../lib/quota'
import { getVideosDetails } from '../../../utils/youtube'
import { detailsData, unavailableData } from '../../../lib/videos'
import { settlePolls } from '../../../lib/pollStore'
import { STARTER_IDS } from '../../../lib/starters'
import { fillStarters } from '../../../lib/starterStore'
import { STEP_DAYS, isStepKey } from '../../../lib/steps'

// Vercel runs this once a day (see vercel.json) with
// `Authorization: Bearer $CRON_SECRET`.
export const config = { maxDuration: 60 }

const BATCH = 50 // videos.list takes up to 50 ids for 1 quota unit
const PER_RUN = Number(process.env.REFRESH_VIDEOS_PER_RUN || 1000)

/**
 * Keeps stored YouTube data within the 30-day limit in YouTube's developer
 * policies: re-fetches videos last refreshed more than REFRESH_AFTER_DAYS ago,
 * strips YouTube data from videos that have been removed, deletes videos
 * nothing here refers to any more, and clears old search results. 1,000
 * videos cost 20 quota units. It also decides poll ballots and freezes poll
 * results when they're due.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  const cutoff = new Date(Date.now() - REFRESH_AFTER_DAYS * 24 * 3600 * 1000)
  const stale = await prisma.video.findMany({
    where: { available: true, OR: [{ refreshedAt: null }, { refreshedAt: { lt: cutoff } }] },
    select: { id: true },
    orderBy: { refreshedAt: { sort: 'asc', nulls: 'first' } },
    take: PER_RUN,
  })

  let refreshed = 0
  let unavailable = 0
  let failedBatches = 0
  let stoppedEarly: string | null = null

  // Ids that can't be YouTube videos (left by older code) are retired at once.
  const VALID = /^[A-Za-z0-9_-]{11}$/
  const invalid = stale.map((v: { id: string }) => v.id).filter((id: string) => !VALID.test(id))
  if (invalid.length > 0) {
    await prisma.video.updateMany({
      where: { id: { in: invalid } },
      data: unavailableData(),
    })
    unavailable += invalid.length
  }
  const valid = stale.map((v: { id: string }) => v.id).filter((id: string) => VALID.test(id))

  for (let i = 0; i < valid.length; i += BATCH) {
    const ids = valid.slice(i, i + BATCH)
    let found: Map<string, any>
    try {
      found = await getVideosDetails(ids)
    } catch (error: any) {
      const message = String(error?.message || error)
      if (/quota/i.test(message)) {
        // Out of quota: everything else waits for tomorrow.
        stoppedEarly = message
        break
      }
      // Anything else affects this batch only.
      failedBatches++
      continue
    }
    const now = new Date()
    await prisma.$transaction(
      ids.map((id: string) => {
        const v = found.get(id)
        if (v) {
          refreshed++
          return prisma.video.update({ where: { id }, data: detailsData(v, now) })
        }
        unavailable++
        return prisma.video.update({
          where: { id },
          data: unavailableData(now),
        })
      })
    )
  }

  // A video row nobody has rated, saved, favourited, tagged, nominated, put in
  // their five or added to a list is YouTube data we no longer need: delete it
  // rather than refresh it (the starter shelf is in use whoever has rated it). Rows touched in the last day are left, so one being
  // added right now is safe.
  const { count: orphansDeleted } = await prisma.video.deleteMany({
    where: {
      id: { notIn: STARTER_IDS },
      refreshedAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) },
      ratings: { none: {} },
      saved: { none: {} },
      favourites: { none: {} },
      moods: { none: {} },
      pollEntries: { none: {} },
      topPicks: { none: {} },
      listItems: { none: {} },
    },
  })

  let startersAdded = 0
  try {
    startersAdded = await fillStarters()
  } catch (error: any) {
    console.error('Filling the starter shelf failed:', error?.message || error)
  }

  let pollsSettled: string[] = []
  try {
    pollsSettled = await settlePolls()
  } catch (error: any) {
    console.error('Settling polls failed:', error?.message || error)
  }

  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 3600 * 1000)
  const { count: searchesCleared } = await prisma.searchCache.deleteMany({ where: { createdAt: { lt: twoDaysAgo } } })
  const { count: countersCleared } = await prisma.usageCounter.deleteMany({
    where: {
      OR: [
        { updatedAt: { lt: new Date(Date.now() - 3 * 24 * 3600 * 1000) }, NOT: { key: isStepKey } },
        // The admin page adds up a month of these.
        { updatedAt: { lt: new Date(Date.now() - (STEP_DAYS + 3) * 24 * 3600 * 1000) } },
      ],
    },
  })

  // Older activity rows carried a copy of the video title; the feed now reads
  // titles from the refreshed Video table, so drop the copies.
  const activityCleaned = await prisma.$executeRaw`UPDATE "Activity" SET data = (data::jsonb - 'title' - 'channel') WHERE data::jsonb ? 'title' OR data::jsonb ? 'channel'`

  // The feed only shows the last week, so older activity goes. (This used to
  // run on 1% of ratings, which on a quiet day meant almost never.)
  const { count: activityDeleted } = await prisma.activity.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 7 * 864e5) } } })

  return res
    .status(200)
    .json({
      checked: stale.length,
      refreshed,
      unavailable,
      failedBatches,
      orphansDeleted,
      startersAdded,
      pollsSettled,
      searchesCleared,
      countersCleared,
      activityCleaned,
      activityDeleted,
      stoppedEarly,
    })
}
