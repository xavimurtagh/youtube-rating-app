import { prisma } from './prisma'
import { getVideosDetails } from '../utils/youtube'
import { spend } from './budget'
import { pacificDayKey } from './quota'
import { detailsData, unavailableData } from './videos'
import { STARTER_IDS } from './starters'

export interface StarterVideo {
  id: string
  title: string
  channel: string
}

/** Lookups a day spent filling the shelf: two fill it, so this is a few tries. */
const FILLS_PER_DAY = 6
const KEEP_MS = 10 * 60_000

let kept: { at: number; videos: StarterVideo[] } | null = null

/**
 * Creates rows for starter videos we don't hold yet, up to 50 a call. Ones
 * YouTube no longer has are kept as unavailable, so they aren't asked for again.
 */
export async function fillStarters(now: Date = new Date()): Promise<number> {
  const held = await prisma.video.findMany({ where: { id: { in: STARTER_IDS } }, select: { id: true } })
  const have = new Set(held.map((v) => v.id))
  const missing = STARTER_IDS.filter((id) => !have.has(id))
  let added = 0
  for (let i = 0; i < missing.length; i += 50) {
    if (!(await spend(`starters:${pacificDayKey(now)}`, FILLS_PER_DAY))) break
    const ids = missing.slice(i, i + 50)
    const found = await getVideosDetails(ids)
    // An answer with nothing in it is YouTube having a bad moment, not fifty removals.
    if (found.size === 0 && ids.length > 1) break
    const rows = ids.map((id) => ({ id, ...(found.has(id) ? detailsData(found.get(id), now) : unavailableData(now)) }))
    added += (await prisma.video.createMany({ data: rows, skipDuplicates: true })).count
  }
  if (added) kept = null
  return added
}

/** The shelf, in order, with titles from our own refreshed copies. `fill` may ask YouTube for missing ones. */
export async function starterVideos({ fill = false } = {}): Promise<StarterVideo[]> {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.videos
  const read = () => prisma.video.findMany({ where: { id: { in: STARTER_IDS } }, select: { id: true, title: true, channel: true, available: true } })
  let rows = await read()
  if (fill && rows.length < STARTER_IDS.length) {
    try {
      if (await fillStarters()) rows = await read()
    } catch (error: any) {
      console.error('Could not fill the starter shelf:', error?.message || error)
    }
  }
  const byId = new Map(rows.filter((r) => r.available).map((r) => [r.id, { id: r.id, title: r.title, channel: r.channel }]))
  const videos = STARTER_IDS.flatMap((id) => byId.get(id) || [])
  // A half-filled shelf isn't worth remembering.
  if (rows.length === STARTER_IDS.length) kept = { at: Date.now(), videos }
  return videos
}
