/**
 * Pure recommendation logic — no database or framework dependencies.
 *
 * All Prisma access lives in the API route (`pages/api/recommendations.ts`);
 * these functions operate on plain data so they can be unit-tested
 * deterministically. See `test/recommend.test.ts`.
 */

export interface VideoLite {
  id: string
  title?: string | null
  channel?: string | null
  category?: string | null
  thumbnail?: string | null
  duration?: string | null
}

export interface RatingLite {
  videoId: string
  score: number
  video?: VideoLite | null
}

/** publicProfile false means the person may be counted but never named. */
export interface NeighbourRating {
  videoId: string
  score: number
  user: { id?: string; name: string; publicProfile?: boolean }
}

export interface Neighbour {
  userId: string
  user: { id?: string; name: string; publicProfile?: boolean }
  /** tasteMatch: 0 to 1. Used for ranking, for weighting, and as the % shown. */
  similarity: number
  commonRatings: number
}

export interface CandidateRating {
  userId: string
  videoId: string
  score: number
  video: VideoLite
}

export type RecommendationSource = 'similar_users' | 'channel' | 'category' | 'popular' | 'house'

/** Structured explanation, so the interface can write a precise sentence. */
export type Because =
  /** name and rating are null when the neighbour's profile is private. */
  | { kind: 'neighbour'; name: string | null; similarity: number; rating: number | null }
  | { kind: 'category'; category: string }
  | { kind: 'channel'; channel: string }
  | { kind: 'community' }
  /** Chosen by us, from the starter shelf (lib/starters.ts), not from ratings. */
  | { kind: 'house'; liked: string | null }

export interface Recommendation {
  video: VideoLite
  /** 0–100 */
  matchScore: number
  avgRating: number
  recommenderCount: number
  source: RecommendationSource
  reason: string
  because?: Because
}

export interface RecommendOptions {
  minOverlap: number
  minSimilarity: number
  maxNeighbours: number
  minCandidateScore: number
  maxRecommendations: number
  likedAffinityMinAvg: number
}

export const RECOMMEND_DEFAULTS: RecommendOptions = {
  minOverlap: 3,           // common ratings needed to compare two users
  minSimilarity: 0.5,      // below this, two people aren't a match
  maxNeighbours: 25,
  minCandidateScore: 7,    // only surface videos rated this highly
  maxRecommendations: 60,  // the pool each day's picks are chosen from
  likedAffinityMinAvg: 7,  // channel/category counts as "liked" at this avg
}

export const round1 = (n: number) => Math.round(n * 10) / 10
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

/** Where a rating stops being so-so and starts being a recommendation. */
const NEUTRAL = 7.5
/** Softens the comparison, so a point's difference on so-so videos isn't a clash. */
const SOFTEN = 2
/** How many shared videos it takes for a match to count for half of what it looks like. */
const DOUBT = 2

/**
 * How alike two people's taste is, from 0 to 1, given their scores for the same
 * videos (index-aligned arrays). It looks at two things:
 *
 * - How far apart their scores are, next to how strongly they feel. Loving what
 *   someone else hates pulls it down, however similar the ups and downs look.
 *   Ratings bunch up near the top of the scale, so it measures from NEUTRAL:
 *   two people who both rate everything 7 to 10, in no particular agreement,
 *   come out around a half rather than looking like twins.
 * - How many videos they share. Three the same is a promising start (60%), and
 *   it takes dozens to get near 100%.
 */
export function tasteMatch(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length)
  if (n === 0) return 0
  let apart = 0
  let feeling = 0
  for (let i = 0; i < n; i++) {
    apart += (a[i] - b[i]) ** 2
    feeling += (a[i] - NEUTRAL) ** 2 + (b[i] - NEUTRAL) ** 2
  }
  const agreement = 1 - apart / (feeling + SOFTEN * n)
  return clamp(agreement, 0, 1) * (n / (n + DOUBT))
}

/**
 * Rank other users by taste similarity to me.
 *
 * `ratingsByUser` maps each other user's id to *their ratings of videos I have
 * also rated* (the caller is expected to pre-filter to my video ids).
 */
export function computeNeighbours(
  myScoreByVideo: Map<string, number>,
  ratingsByUser: Map<string, NeighbourRating[]>,
  opts: RecommendOptions = RECOMMEND_DEFAULTS
): Neighbour[] {
  const neighbours: Neighbour[] = []

  for (const [userId, theirCommon] of ratingsByUser) {
    const mine: number[] = []
    const theirs: number[] = []
    for (const r of theirCommon) {
      const myScore = myScoreByVideo.get(r.videoId)
      if (myScore === undefined) continue
      mine.push(myScore)
      theirs.push(r.score)
    }
    if (mine.length < opts.minOverlap) continue

    const similarity = tasteMatch(mine, theirs)
    if (similarity < opts.minSimilarity) continue

    neighbours.push({ userId, user: theirCommon[0].user, similarity, commonRatings: mine.length })
  }

  return neighbours
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, opts.maxNeighbours)
}

/**
 * Collaborative-filtering recommendations: videos my neighbours rated highly
 * that I haven't seen, scored by a similarity-weighted predicted rating mapped
 * to 0–100. `candidates` should include their low ratings of those videos too:
 * one fan among three people who disliked it isn't a pick. The prediction
 * starts from an ordinary rating, so one person's 10 doesn't outrank three 9s.
 */
export function scoreCollaborative(
  neighbours: Neighbour[],
  candidates: CandidateRating[],
  opts: RecommendOptions = RECOMMEND_DEFAULTS
): Recommendation[] {
  if (neighbours.length === 0) return []
  const simByUser = new Map(neighbours.map(n => [n.userId, n]))

  const byVideo = new Map<string, {
    video: VideoLite
    weightedSum: number
    simSum: number
    scoreSum: number
    count: number
    reasons: { user: string; named: boolean; rating: number; similarity: number }[]
  }>()

  for (const r of candidates) {
    if (!r.video) continue
    const neighbour = simByUser.get(r.userId)
    if (!neighbour) continue

    let v = byVideo.get(r.videoId)
    if (!v) {
      v = { video: r.video, weightedSum: 0, simSum: 0, scoreSum: 0, count: 0, reasons: [] }
      byVideo.set(r.videoId, v)
    }
    v.weightedSum += neighbour.similarity * r.score
    v.simSum += neighbour.similarity
    v.scoreSum += r.score
    v.count += 1
    if (r.score < opts.minCandidateScore) continue
    v.reasons.push({
      user: neighbour.user.name,
      named: neighbour.user.publicProfile !== false,
      rating: r.score,
      similarity: Math.round(neighbour.similarity * 100),
    })
  }

  const recs: Recommendation[] = []
  for (const v of byVideo.values()) {
    if (v.reasons.length === 0) continue
    const predicted = (v.weightedSum + NEUTRAL) / (v.simSum + 1)
    if (predicted < opts.minCandidateScore) continue
    const avgRating = v.scoreSum / v.count
    const lead = v.reasons
      .slice()
      .sort((a, b) => b.rating * b.similarity - a.rating * a.similarity)[0]
    recs.push({
      video: v.video,
      matchScore: clamp(Math.round(predicted * 10), 0, 100),
      avgRating: round1(avgRating),
      recommenderCount: v.reasons.length,
      source: 'similar_users',
      reason: similarUsersReason(v.reasons.length),
      because: lead.named
        ? { kind: 'neighbour', name: lead.user, similarity: lead.similarity, rating: lead.rating }
        : { kind: 'neighbour', name: null, similarity: lead.similarity, rating: null },
    })
  }

  return recs
    .sort((a, b) => b.matchScore - a.matchScore || b.recommenderCount - a.recommenderCount)
    .slice(0, opts.maxRecommendations)
}

// Plain text for older clients. It never names anyone: the structured
// `because` decides who may be named.
function similarUsersReason(count: number): string {
  return count === 1
    ? 'Someone with taste like yours rated this highly.'
    : `${count} people with taste like yours rated this highly.`
}

/** The set of values (channels or categories) the user rates at/above `minAvg`. */
export function affinitySet(
  myRatings: RatingLite[],
  pick: (v: VideoLite) => string | null | undefined,
  minAvg: number
): Set<string> {
  const stats = new Map<string, { sum: number; count: number }>()
  for (const r of myRatings) {
    if (!r.video) continue
    const key = pick(r.video)
    if (!key || key === 'Unknown Channel') continue
    const s = stats.get(key) || { sum: 0, count: 0 }
    s.sum += r.score
    s.count += 1
    stats.set(key, s)
  }
  const liked = new Set<string>()
  for (const [key, s] of stats) {
    if (s.sum / s.count >= minAvg) liked.add(key)
  }
  return liked
}

/**
 * Cold-start / sparsity fallback. Pure collaborative filtering returns nothing
 * until users share rated videos, which is rare with a small user base. This
 * ranks highly-rated videos I haven't seen, preferring categories and channels
 * I already rate highly, then community popularity.
 */
export function scoreFallback(
  myRatings: RatingLite[],
  candidates: CandidateRating[],
  excludeIds: string[],
  opts: RecommendOptions = RECOMMEND_DEFAULTS
): Recommendation[] {
  const seen = new Set<string>([...myRatings.map(r => r.videoId), ...excludeIds])
  const likedChannels = affinitySet(myRatings, v => v.channel, opts.likedAffinityMinAvg)
  const likedCategories = affinitySet(myRatings, v => v.category, opts.likedAffinityMinAvg)

  const byVideo = new Map<string, { video: VideoLite; sum: number; count: number }>()
  for (const r of candidates) {
    if (!r.video || seen.has(r.videoId)) continue
    if (r.score < opts.minCandidateScore) continue
    let v = byVideo.get(r.videoId)
    if (!v) {
      v = { video: r.video, sum: 0, count: 0 }
      byVideo.set(r.videoId, v)
    }
    v.sum += r.score
    v.count += 1
  }

  const recs: Recommendation[] = []
  for (const v of byVideo.values()) {
    const avg = v.sum / v.count
    const base = Math.round((avg / 10) * 100)
    const categoryMatch = !!v.video.category && likedCategories.has(v.video.category)
    const channelMatch = !!v.video.channel && likedChannels.has(v.video.channel)

    let source: RecommendationSource = 'popular'
    let because: Because = { kind: 'community' }
    let reason = `Popular with the community — average ${round1(avg)}/10 across ${v.count} rating(s).`
    let boost = 0
    if (categoryMatch) {
      source = 'category'
      because = { kind: 'category', category: v.video.category as string }
      boost = 12
      reason = `In ${v.video.category}, a category you rate highly — community average ${round1(avg)}/10 across ${v.count} rating(s).`
    } else if (channelMatch) {
      source = 'channel'
      because = { kind: 'channel', channel: v.video.channel as string }
      boost = 10
      reason = `From ${v.video.channel}, a channel you rate highly — community average ${round1(avg)}/10 across ${v.count} rating(s).`
    }

    recs.push({
      video: v.video,
      matchScore: clamp(base + boost, 0, 100),
      avgRating: round1(avg),
      recommenderCount: v.count,
      source,
      reason,
      because,
    })
  }

  const rank: Record<RecommendationSource, number> = { similar_users: 0, category: 1, channel: 2, popular: 3, house: 4 }
  return recs.sort((a, b) =>
    rank[a.source] - rank[b.source] ||
    b.recommenderCount - a.recommenderCount ||
    b.matchScore - a.matchScore
  )
}

export interface CommunityPick {
  video: VideoLite
  avgRating: number
  ratingCount: number
  /** Bayesian-smoothed score used for ranking */
  score: number
}

/**
 * Community favourites for cold start: the best-rated videos among members,
 * ranked by a Bayesian average so that two perfect 10s can't outrank twenty
 * strong 9s. Every video is pulled toward the community's mean rating until
 * it has enough ratings to speak for itself.
 */
export function communityFavourites(
  ratings: CandidateRating[],
  excludeIds: string[] = [],
  opts: { priorWeight?: number; minRatings?: number; limit?: number } = {}
): CommunityPick[] {
  const priorWeight = opts.priorWeight ?? 3
  const minRatings = opts.minRatings ?? 2
  const limit = opts.limit ?? 12
  if (ratings.length === 0) return []

  const exclude = new Set(excludeIds)
  const mean = ratings.reduce((s, r) => s + r.score, 0) / ratings.length

  const byVideo = new Map<string, { video: VideoLite; sum: number; count: number }>()
  for (const r of ratings) {
    if (!r.video || exclude.has(r.videoId)) continue
    let v = byVideo.get(r.videoId)
    if (!v) {
      v = { video: r.video, sum: 0, count: 0 }
      byVideo.set(r.videoId, v)
    }
    v.sum += r.score
    v.count += 1
  }

  const picks: CommunityPick[] = []
  for (const v of byVideo.values()) {
    if (v.count < minRatings) continue
    picks.push({
      video: v.video,
      avgRating: round1(v.sum / v.count),
      ratingCount: v.count,
      score: (priorWeight * mean + v.sum) / (priorWeight + v.count),
    })
  }

  return picks.sort((a, b) => b.score - a.score || b.ratingCount - a.ratingCount).slice(0, limit)
}

/** Merge collaborative results with fallback, de-duplicating by video id. */
export function mergeRecommendations(
  primary: Recommendation[],
  fallback: Recommendation[],
  max: number
): Recommendation[] {
  const seen = new Set(primary.map(r => r.video.id))
  const merged = [...primary]
  for (const r of fallback) {
    if (seen.has(r.video.id)) continue
    seen.add(r.video.id)
    merged.push(r)
  }
  return merged.slice(0, max)
}
