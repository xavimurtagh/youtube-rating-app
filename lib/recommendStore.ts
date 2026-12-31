import { prisma } from './prisma'
import {
  RECOMMEND_DEFAULTS as D,
  computeNeighbours,
  scoreCollaborative,
  scoreFallback,
  mergeRecommendations,
  type NeighbourRating,
  type CandidateRating,
  type Recommendation,
} from './recommend'
import { answeredIds } from './pickStore'
import { sealedSet } from './pollStore'
import { UNLOCK, housePicks } from './starters'

const POPULARITY_SCAN_LIMIT = 2000 // cap the fallback scan for large datasets

/**
 * Everything we could suggest to a member, best first, each with its reason:
 * for Today and for the weekly email. Members who've turned recommendations
 * off mustn't get here (both callers check). `ranked` is empty until they've
 * rated UNLOCK videos.
 */
export async function recommendFor(me: { id: string }): Promise<{ ratingCount: number; ranked: Recommendation[] }> {
  // Bounded work per request: the most recent 1,000 ratings are plenty to
  // find neighbours. (A nightly precompute replaces this at scale.)
  const myRatings = await prisma.rating.findMany({
    where: { userId: me.id },
    include: { video: true },
    orderBy: { ratedAt: 'desc' },
    take: 1000,
  })

  if (myRatings.length < UNLOCK) return { ratingCount: myRatings.length, ranked: [] }

  const myVideoIds = myRatings.map(r => r.videoId)
  const myScoreByVideo = new Map<string, number>(myRatings.map(r => [r.videoId, r.score]))

  // Never suggested: anything rated (including beyond the most recent 1,000)
  // or waved away.
  const [allMine, answered] = await Promise.all([
    prisma.rating.findMany({ where: { userId: me.id }, select: { videoId: true } }),
    answeredIds(me.id),
  ])
  const exclude = new Set([...allMine.map((r) => r.videoId), ...answered])

  // 1) Collaborative filtering. Only consider ratings from users who allow
  //    their data to power recommendations.
  const others = await prisma.rating.findMany({
    where: {
      userId: { not: me.id },
      videoId: { in: myVideoIds },
      user: { allowRecommendations: true },
    },
    include: { user: { select: { id: true, name: true, publicProfile: true } } },
    take: 20000,
  })

  const ratingsByUser = new Map<string, NeighbourRating[]>()
  for (const r of others) {
    const arr = ratingsByUser.get(r.userId) || []
    arr.push({ videoId: r.videoId, score: r.score, user: r.user })
    ratingsByUser.set(r.userId, arr)
  }

  const neighbours = computeNeighbours(myScoreByVideo, ratingsByUser)

  let recommendations: Recommendation[] = []
  if (neighbours.length > 0) {
    const theirs = { userId: { in: neighbours.map(n => n.userId) }, user: { allowRecommendations: true } }
    const select = { userId: true, videoId: true, score: true, video: true } as const
    const liked = (
      await prisma.rating.findMany({
        where: { ...theirs, videoId: { notIn: myVideoIds }, score: { gte: D.minCandidateScore }, video: { available: true } },
        select,
        orderBy: { score: 'desc' },
        take: 5000,
      })
    ).filter(c => !exclude.has(c.videoId))
    // And what the others among them thought of those same videos.
    const disliked = await prisma.rating.findMany({
      where: { ...theirs, videoId: { in: [...new Set(liked.map(c => c.videoId))] }, score: { lt: D.minCandidateScore } },
      select,
      take: 5000,
    })
    const candLite: CandidateRating[] = [...liked, ...disliked]
    recommendations = scoreCollaborative(neighbours, candLite)
    // Weighed up and turned down: it doesn't come back as a general favourite.
    for (const c of candLite) exclude.add(c.videoId)
  }

  // 2) Cold-start / sparsity fallback: category & channel affinity + popularity.
  if (recommendations.length < D.maxRecommendations) {
    const popular = await prisma.rating.findMany({
      where: {
        userId: { not: me.id },
        score: { gte: D.minCandidateScore },
        user: { allowRecommendations: true },
        video: { available: true },
      },
      include: { video: true },
      orderBy: { ratedAt: 'desc' },
      take: POPULARITY_SCAN_LIMIT,
    })
    const popLite: CandidateRating[] = popular.map(c => ({
      userId: c.userId,
      videoId: c.videoId,
      score: c.score,
      video: c.video,
    }))
    const fallback = scoreFallback(myRatings, popLite, [...exclude])
    recommendations = mergeRecommendations(recommendations, fallback, D.maxRecommendations)
  }

  // 3) Too few members' ratings to go round: hand-picked videos, after the
  //    rest, each saying that's what it is.
  if (recommendations.length < D.maxRecommendations) {
    const wanted = housePicks(myRatings, exclude)
    const held = await prisma.video.findMany({ where: { id: { in: wanted.map(w => w.id) }, available: true } })
    const videos = new Map(held.map(v => [v.id, v]))
    const house = wanted.flatMap(({ id, liked }): Recommendation[] => {
      const video = videos.get(id)
      return video
        ? [{ video, matchScore: 0, avgRating: 0, recommenderCount: 0, source: 'house', reason: 'Chosen by hand', because: { kind: 'house', liked } }]
        : []
    })
    recommendations = mergeRecommendations(recommendations, house, D.maxRecommendations)
  }

  // While a poll is being voted on, nobody's score for a nominee is shown.
  const sealed = await sealedSet(recommendations.map((r) => r.video.id))
  for (const r of recommendations) {
    if (!sealed.has(r.video.id)) continue
    r.avgRating = 0
    if (r.because?.kind === 'neighbour') r.because = { ...r.because, rating: null }
  }
  return { ratingCount: myRatings.length, ranked: recommendations }
}
