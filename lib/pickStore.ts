import { prisma } from './prisma'
import { LEAD, chooseDay, type PastPick, type PickAnswer } from './picks'

/** Unanswered picks are forgotten after this long. */
const FORGET_DAYS = 90

/**
 * What each member has been shown and waved away. If the table can't be read,
 * members still get their picks; they just don't change from day to day.
 */

/** Videos this member has said they've seen, or aren't for them. */
export async function answeredIds(userId: string): Promise<string[]> {
  try {
    const rows = await prisma.pick.findMany({ where: { userId, answer: { not: null } }, select: { videoId: true } })
    return rows.map((r) => r.videoId)
  } catch (error) {
    console.error('Could not read answered picks:', error)
    return []
  }
}

/** Today's picks for a member, in order, chosen once and then remembered. */
export async function picksForDay(userId: string, ranked: string[], day: string): Promise<string[]> {
  let past: PastPick[]
  try {
    past = await prisma.pick.findMany({ where: { userId, answer: null }, select: { videoId: true, day: true, place: true, ledOn: true } })
  } catch (error) {
    console.error('Could not read past picks:', error)
    return chooseDay(ranked, [], day)
  }

  const picks = chooseDay(ranked, past, day)
  const before = new Map(past.map((p) => [p.videoId, p]))
  // Only what's new or newly in front. Anything dealt with today keeps its
  // place, so nothing shuffles while the member works through the list.
  const changed = picks
    .map((videoId, place) => ({ videoId, place, lead: place < LEAD }))
    .filter(({ videoId, lead }) => {
      const p = before.get(videoId)
      return !p || p.day !== day || (lead && p.ledOn !== day)
    })
  if (!changed.length) return picks

  try {
    const nextPlace = Math.max(-1, ...past.filter((p) => p.day === day).map((p) => p.place)) + 1
    const placeOf = (videoId: string, i: number) => (before.get(videoId)?.day === day ? before.get(videoId)!.place : nextPlace + i)
    const rows = changed.map((c, i) => ({ videoId: c.videoId, day, place: placeOf(c.videoId, i), ledOn: c.lead ? day : before.get(c.videoId)?.ledOn ?? null }))
    await prisma.$transaction([
      // Skipping duplicates: the page can ask twice at once, and both ask for the same.
      prisma.pick.createMany({ data: rows.filter((r) => !before.has(r.videoId)).map((r) => ({ userId, ...r })), skipDuplicates: true }),
      ...rows
        .filter((r) => before.has(r.videoId))
        .map(({ videoId, ...data }) => prisma.pick.updateMany({ where: { userId, videoId }, data })),
      prisma.pick.deleteMany({ where: { userId, answer: null, updatedAt: { lt: new Date(Date.now() - FORGET_DAYS * 24 * 3600 * 1000) } } }),
    ])
  } catch (error) {
    console.error('Could not remember picks:', error)
  }
  return picks
}

/** The same picks, only looked at: for the weekly email, which shouldn't use up what Today would show. */
export async function peekDay(userId: string, ranked: string[], day: string): Promise<string[]> {
  const past = await prisma.pick.findMany({ where: { userId, answer: null }, select: { videoId: true, day: true, place: true, ledOn: true } })
  return chooseDay(ranked, past, day)
}

/** Wave a pick away, or (null) bring it back. False if we don't hold that video. */
export async function answerPick(userId: string, videoId: string, answer: PickAnswer | null): Promise<boolean> {
  if (answer === null) {
    await prisma.pick.updateMany({ where: { userId, videoId }, data: { answer: null } })
    return true
  }
  const video = await prisma.video.findUnique({ where: { id: videoId }, select: { id: true } })
  if (!video) return false
  await prisma.pick.upsert({
    where: { userId_videoId: { userId, videoId } },
    create: { userId, videoId, answer },
    update: { answer },
  })
  return true
}
