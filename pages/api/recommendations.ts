import { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../lib/prisma'
import { getUser } from '../../lib/auth'
import { enforceRateLimit } from '../../lib/rateLimit'
import {
  RECOMMEND_DEFAULTS as D,
  computeNeighbours,
  scoreCollaborative,
  scoreFallback,
  mergeRecommendations,
  type NeighbourRating,
  type CandidateRating,
  type Recommendation,
} from '../../lib/recommend'
import { pickDay } from '../../lib/picks'
import { answeredIds, picksForDay } from '../../lib/pickStore'
import { UNLOCK, housePicks } from '../../lib/starters'

const POPULARITY_SCAN_LIMIT = 2000 // cap the fallback scan for large datasets

/**
 * GET ?day=YYYY-MM-DD (the member's own date): the day's picks, in order. They
 * change each day and stay put within it (lib/picks.ts).
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const me = await getUser(req, res)
    if (!me) {
      return res.status(401).json({ error: 'Unauthorized' })
    }
    if (!(await enforceRateLimit(req, res, { id: `recommendations:${me.id}`, limit: 20, windowMs: 60_000 }))) {
      return
    }

    // Respect the user's own personalization preference.
    if (!me.allowRecommendations) {
      return res.status(200).json({ recommendations: [], personalizationDisabled: true })
    }

    // Bounded work per request: the most recent 1,000 ratings are plenty to
    // find neighbours. (A nightly precompute replaces this at scale.)
    const myRatings = await prisma.rating.findMany({
      where: { userId: me.id },
      include: { video: true },
      orderBy: { ratedAt: 'desc' },
      take: 1000,
    })

    if (myRatings.length < UNLOCK) {
      return res.status(400).json({
        error: `Need at least ${UNLOCK} ratings (you have ${myRatings.length})`,
        userRatingCount: myRatings.length,
      })
    }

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

    const byId = new Map(recommendations.map(r => [r.video.id, r]))
    const today = await picksForDay(me.id, [...byId.keys()], pickDay(req.query.day))
    return res.status(200).json({ recommendations: today.map(id => byId.get(id)) })
  } catch (error) {
    console.error('Recommendations API error:', error)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
