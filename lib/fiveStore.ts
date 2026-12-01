import { prisma } from './prisma'
import { ensureVideo } from './videos'
import { creatorsFromRatings, FiveInput, FIVE } from './five'

/**
 * The database side of Your five. Titles and channel names always come from
 * the refreshed Video rows; TopPick holds ids, positions and notes only.
 */

export interface FiveVideo {
  position: number
  videoId: string
  title: string
  channel: string
  duration: string | null
  available: boolean
  note: string | null
  score: number | null
}

export interface FiveCreator {
  position: number
  videoId: string
  channelId: string | null
  name: string
  note: string | null
}

export interface FiveView {
  owner: { id: string; name: string; publicProfile: boolean }
  videos: FiveVideo[]
  creators: FiveCreator[]
}

/** Someone's five, with their scores when they're allowed to be shown. */
export async function loadFive(owner: { id: string; name: string; publicProfile: boolean }, { withScores = true } = {}): Promise<FiveView> {
  const picks = await prisma.topPick.findMany({
    where: { userId: owner.id },
    orderBy: [{ kind: 'asc' }, { position: 'asc' }],
    include: { video: { select: { title: true, channel: true, duration: true, available: true, channelId: true } } },
  })
  const videoIds = picks.filter((p) => p.kind === 'video').map((p) => p.videoId)
  const scores = withScores && videoIds.length
    ? new Map(
        (await prisma.rating.findMany({ where: { userId: owner.id, videoId: { in: videoIds } }, select: { videoId: true, score: true } })).map((r) => [
          r.videoId,
          r.score,
        ])
      )
    : new Map<string, number>()

  return {
    owner: { id: owner.id, name: owner.name, publicProfile: owner.publicProfile },
    videos: picks
      .filter((p) => p.kind === 'video')
      .map((p) => ({
        position: p.position,
        videoId: p.videoId,
        title: p.video.available ? p.video.title : 'No longer on YouTube',
        channel: p.video.available ? p.video.channel : '',
        duration: p.video.duration,
        available: p.video.available,
        note: p.note,
        score: scores.get(p.videoId) ?? null,
      })),
    creators: picks
      .filter((p) => p.kind === 'creator')
      .map((p) => ({
        position: p.position,
        videoId: p.videoId,
        channelId: p.channelId || p.video.channelId || null,
        name: p.video.channel || 'A creator',
        note: p.note,
      })),
  }
}

/** What to choose from: your rated videos, best first, and the creators behind them. */
export async function fiveCandidates(userId: string) {
  const rows = await prisma.rating.findMany({
    where: { userId, video: { available: true } },
    orderBy: [{ score: 'desc' }, { ratedAt: 'desc' }],
    take: 400,
    select: { score: true, video: { select: { id: true, title: true, channel: true, channelId: true, duration: true } } },
  })
  return {
    videos: rows.slice(0, 60).map((r) => ({
      videoId: r.video.id,
      title: r.video.title,
      channel: r.video.channel,
      duration: r.video.duration,
      score: r.score,
    })),
    creators: creatorsFromRatings(
      rows.map((r) => ({ videoId: r.video.id, score: r.score, channel: r.video.channel, channelId: r.video.channelId }))
    ).slice(0, 40),
  }
}

export type SaveFiveResult = { ok: boolean; status?: number; error?: string }

/**
 * Replaces someone's five. New videos are looked up first (each spends one of
 * the member's daily lookups); a creator is kept once, however many of their
 * videos are offered.
 */
export async function saveFive(userId: string, input: FiveInput): Promise<SaveFiveResult> {
  const ids = [...new Set([...input.videos, ...input.creators].map((i) => i.videoId))]
  const known = new Set((await prisma.video.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((v) => v.id))
  for (const id of ids) {
    if (known.has(id)) continue
    const result = await ensureVideo(id, {}, userId)
    if (result === 'limited') return { ok: false, status: 429, error: 'You’ve added a lot of new videos today. Try that one again tomorrow.' }
    if (result === 'missing') return { ok: false, status: 400, error: 'We couldn’t find one of those videos on YouTube.' }
  }

  const rows = await prisma.video.findMany({ where: { id: { in: ids } }, select: { id: true, channel: true, channelId: true, available: true } })
  const byId = new Map(rows.map((v) => [v.id, v]))

  const seenChannels = new Set<string>()
  const creators = input.creators.filter((c) => {
    const v = byId.get(c.videoId)
    if (!v || !v.available || !v.channel) return false
    const key = v.channelId || `name:${v.channel.toLowerCase()}`
    if (seenChannels.has(key)) return false
    seenChannels.add(key)
    return true
  })
  const videos = input.videos.filter((i) => byId.get(i.videoId)?.available)

  await prisma.$transaction([
    prisma.topPick.deleteMany({ where: { userId } }),
    prisma.topPick.createMany({
      data: [
        ...videos.slice(0, FIVE).map((v, i) => ({ userId, kind: 'video', position: i + 1, videoId: v.videoId, note: v.note })),
        ...creators.slice(0, FIVE).map((c, i) => ({
          userId,
          kind: 'creator',
          position: i + 1,
          videoId: c.videoId,
          channelId: byId.get(c.videoId)?.channelId || null,
          note: c.note,
        })),
      ],
    }),
  ])
  return { ok: true }
}
