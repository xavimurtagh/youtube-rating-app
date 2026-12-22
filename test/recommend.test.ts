import { describe, it, expect } from 'vitest'
import {
  tasteMatch,
  computeNeighbours,
  scoreCollaborative,
  affinitySet,
  scoreFallback,
  mergeRecommendations,
  communityFavourites,
  type NeighbourRating,
  type Neighbour,
  type CandidateRating,
  type RatingLite,
} from '../lib/recommend'

describe('tasteMatch', () => {
  const times = (n: number, a: number[]) => Array.from({ length: n }, () => a).flat()

  it('is low for people who love and hate the same things in the same order', () => {
    // The same ups and downs, at opposite ends of the scale.
    expect(tasteMatch([9, 9, 10, 8], [2, 2, 3, 1])).toBe(0)
  })
  it('sees agreement when someone gives everything the same score', () => {
    expect(tasteMatch([9, 9, 10, 8], [9, 9, 9, 9])).toBeGreaterThan(0.55)
  })
  it('grows with the number of videos shared, and is never certain', () => {
    const at = (n: number) => tasteMatch(times(n, [9]), times(n, [9]))
    expect(at(3)).toBeCloseTo(0.6, 10)
    expect(at(10)).toBeCloseTo(0.833, 2)
    expect(at(40)).toBeGreaterThan(0.95)
    expect(at(500)).toBeLessThan(1)
  })
  it('is about a half for people who rate everything well but agree on nothing in particular', () => {
    // Every pairing of 7, 8, 9 and 10: no relationship between the two.
    const a: number[] = [], b: number[] = []
    for (const x of [7, 8, 9, 10]) for (const y of [7, 8, 9, 10]) { a.push(x); b.push(y) }
    const m = tasteMatch(a, b)
    expect(m).toBeGreaterThan(0.35)
    expect(m).toBeLessThan(0.6)
  })
  it('is 0 for reversed scores and for nothing in common, and the same either way round', () => {
    expect(tasteMatch([2, 4, 6, 8, 10], [10, 8, 6, 4, 2])).toBe(0)
    expect(tasteMatch([], [])).toBe(0)
    expect(tasteMatch([9, 7, 4], [8, 8, 5])).toBe(tasteMatch([8, 8, 5], [9, 7, 4]))
  })
})

describe('computeNeighbours', () => {
  const myScoreByVideo = new Map([
    ['v1', 2], ['v2', 4], ['v3', 6], ['v4', 8], ['v5', 10],
  ])

  const mk = (name: string, scores: Record<string, number>): NeighbourRating[] =>
    Object.entries(scores).map(([videoId, score]) => ({ videoId, score, user: { name } }))

  it('ranks people by match, drops opposites and those with too little in common', () => {
    const ratingsByUser = new Map<string, NeighbourRating[]>([
      ['A', mk('Alice', { v1: 2, v2: 4, v3: 6, v4: 8, v5: 10 })], // identical
      ['B', mk('Bob',   { v1: 10, v2: 8, v3: 6, v4: 4, v5: 2 })], // reversed → dropped
      ['C', mk('Cara',  { v1: 2, v2: 4 })],                       // overlap 2 → dropped
      ['D', mk('Dave',  { v1: 3, v2: 5, v3: 7, v4: 9 })],         // a point apart, four shared
    ])

    const neighbours = computeNeighbours(myScoreByVideo, ratingsByUser)
    expect(neighbours.map(n => n.userId)).toEqual(['A', 'D'])
    expect(neighbours[0].commonRatings).toBe(5)
    expect(neighbours[0].similarity).toBeCloseTo(5 / 7, 10)
    expect(neighbours[1].similarity).toBeLessThan(neighbours[0].similarity)
  })
})

describe('scoreCollaborative', () => {
  const neighbours: Neighbour[] = [
    { userId: 'A', user: { name: 'Alice' }, similarity: 0.8, commonRatings: 5 },
    { userId: 'D', user: { name: 'Dave' }, similarity: 0.6, commonRatings: 4 },
  ]

  it('scores by similarity-weighted predicted rating, ignores non-neighbours', () => {
    const candidates: CandidateRating[] = [
      { userId: 'A', videoId: 'x', score: 10, video: { id: 'x', title: 'X' } },
      { userId: 'D', videoId: 'x', score: 8, video: { id: 'x', title: 'X' } },
      { userId: 'A', videoId: 'y', score: 7, video: { id: 'y', title: 'Y' } },
      { userId: 'Z', videoId: 'q', score: 10, video: { id: 'q', title: 'Q' } }, // not a neighbour
    ]
    const recs = scoreCollaborative(neighbours, candidates)
    expect(recs.map(r => r.video.id)).toEqual(['x', 'y'])
    // predicted x = (0.8*10 + 0.6*8 + 7.5) / 2.4 = 8.458 → 85
    expect(recs[0].matchScore).toBe(85)
    expect(recs[0].recommenderCount).toBe(2)
    expect(recs[0].avgRating).toBe(9)
    // predicted y = (0.8*7 + 7.5) / 1.8 = 7.28 → 73
    expect(recs[1].matchScore).toBe(73)
    expect(recs.every(r => r.matchScore >= 0 && r.matchScore <= 100)).toBe(true)
  })

  it('leaves out what most of them disliked, and puts three 9s above one 10', () => {
    const three: Neighbour[] = ['A', 'B', 'C', 'D'].map(id => ({ userId: id, user: { name: id }, similarity: 0.7, commonRatings: 8 }))
    const give = (videoId: string, scores: number[]) =>
      scores.map((score, i) => ({ userId: three[i].userId, videoId, score, video: { id: videoId } }))
    const recs = scoreCollaborative(three, [...give('one', [10]), ...give('split', [10, 2, 3]), ...give('solid', [9, 9, 9]), ...give('mostly', [9, 9, 6])])
    expect(recs.map(r => r.video.id)).toEqual(['solid', 'one', 'mostly'])
    expect(recs[2].recommenderCount).toBe(2) // only the two who liked it are counted as recommending it
  })

  it('returns nothing without neighbours', () => {
    expect(scoreCollaborative([], [])).toEqual([])
  })
})

describe('affinitySet', () => {
  const myRatings: RatingLite[] = [
    { videoId: 'a', score: 9, video: { id: 'a', channel: 'Good', category: 'Music' } },
    { videoId: 'b', score: 8, video: { id: 'b', channel: 'Good', category: 'Music' } },
    { videoId: 'c', score: 3, video: { id: 'c', channel: 'Bad', category: 'Gaming' } },
    { videoId: 'd', score: 5, video: { id: 'd', channel: 'Unknown Channel', category: null } },
  ]

  it('keeps channels at/above the average threshold', () => {
    const liked = affinitySet(myRatings, v => v.channel, 7)
    expect([...liked]).toEqual(['Good'])
  })
  it('keeps categories at/above the average threshold', () => {
    const liked = affinitySet(myRatings, v => v.category, 7)
    expect([...liked]).toEqual(['Music'])
  })
})

describe('scoreFallback', () => {
  const myRatings: RatingLite[] = [
    { videoId: 'a', score: 9, video: { id: 'a', channel: 'Good', category: 'Music' } },
    { videoId: 'b', score: 8, video: { id: 'b', channel: 'Good', category: 'Music' } },
    { videoId: 'c', score: 3, video: { id: 'c', channel: 'Bad', category: 'Gaming' } },
  ]

  it('ranks category match > channel match > popular, excludes seen and low scores', () => {
    const candidates: CandidateRating[] = [
      { userId: 'u1', videoId: 'e', score: 9, video: { id: 'e', channel: 'Good', category: 'Music' } },  // category
      { userId: 'u2', videoId: 'f', score: 8, video: { id: 'f', channel: 'Good', category: 'Gaming' } }, // channel
      { userId: 'u3', videoId: 'g', score: 10, video: { id: 'g', channel: 'Other', category: 'News' } }, // popular
      { userId: 'u4', videoId: 'a', score: 9, video: { id: 'a', channel: 'Good' } },                     // seen → excluded
      { userId: 'u5', videoId: 'h', score: 5, video: { id: 'h', channel: 'Good' } },                     // below threshold
    ]
    const recs = scoreFallback(myRatings, candidates, [])
    expect(recs.map(r => r.video.id)).toEqual(['e', 'f', 'g'])
    expect(recs.map(r => r.source)).toEqual(['category', 'channel', 'popular'])
    expect(recs[0].matchScore).toBe(100) // 90 base + 12 boost, clamped
    expect(recs[1].matchScore).toBe(90)  // 80 base + 10 boost
    expect(recs.every(r => r.matchScore <= 100)).toBe(true)
  })

  it('honours the excludeIds list', () => {
    const candidates: CandidateRating[] = [
      { userId: 'u3', videoId: 'g', score: 10, video: { id: 'g', channel: 'Other', category: 'News' } },
    ]
    expect(scoreFallback(myRatings, candidates, ['g'])).toEqual([])
  })
})

describe('mergeRecommendations', () => {
  const r = (id: string) => ({ video: { id }, matchScore: 0, avgRating: 0, recommenderCount: 0, source: 'popular' as const, reason: '' })

  it('de-duplicates by video id and respects the max', () => {
    const merged = mergeRecommendations([r('x'), r('y')], [r('x'), r('z')], 3)
    expect(merged.map(m => m.video.id)).toEqual(['x', 'y', 'z'])
  })
  it('slices to the max length', () => {
    const merged = mergeRecommendations([r('x'), r('y')], [r('z')], 2)
    expect(merged.map(m => m.video.id)).toEqual(['x', 'y'])
  })
})

describe('explanations (because)', () => {
  it('credits the neighbour who contributed most', () => {
    const neighbours: Neighbour[] = [
      { userId: 'A', user: { name: 'Alice' }, similarity: 0.8, commonRatings: 5 },
      { userId: 'D', user: { name: 'Dave' }, similarity: 0.6, commonRatings: 4 },
    ]
    const recs = scoreCollaborative(neighbours, [
      { userId: 'A', videoId: 'x', score: 9, video: { id: 'x' } },
      { userId: 'D', videoId: 'x', score: 10, video: { id: 'x' } },
    ])
    // Alice: 9 * 80 = 720 beats Dave: 10 * 60 = 600
    expect(recs[0].because).toEqual({ kind: 'neighbour', name: 'Alice', similarity: 80, rating: 9 })
  })

  it('labels fallback picks by kind', () => {
    const mine: RatingLite[] = [
      { videoId: 'a', score: 9, video: { id: 'a', channel: 'Good', category: 'Music' } },
    ]
    const recs = scoreFallback(mine, [
      { userId: 'u1', videoId: 'e', score: 9, video: { id: 'e', channel: 'Other', category: 'Music' } },
      { userId: 'u2', videoId: 'f', score: 9, video: { id: 'f', channel: 'Good', category: 'News' } },
      { userId: 'u3', videoId: 'g', score: 9, video: { id: 'g', channel: 'Else', category: 'News' } },
    ], [])
    expect(recs.map(r => r.because)).toEqual([
      { kind: 'category', category: 'Music' },
      { kind: 'channel', channel: 'Good' },
      { kind: 'community' },
    ])
  })
})

describe('communityFavourites', () => {
  const rating = (videoId: string, score: number, userId = 'u') => ({ userId, videoId, score, video: { id: videoId } })

  it('prefers many strong ratings over a couple of perfect ones (Bayesian average)', () => {
    const ratings = [
      rating('lucky', 10, 'a'), rating('lucky', 10, 'b'),
      ...Array.from({ length: 20 }, (_, i) => rating('solid', 9, `s${i}`)),
      ...Array.from({ length: 10 }, (_, i) => rating('meh', 5, `m${i}`)),
    ]
    const picks = communityFavourites(ratings)
    expect(picks.map(p => p.video.id)).toEqual(['solid', 'lucky', 'meh'])
    expect(picks[0]).toMatchObject({ avgRating: 9, ratingCount: 20 })
  })

  it('excludes videos you have rated and ones with too few ratings', () => {
    const ratings = [rating('seen', 9, 'a'), rating('seen', 9, 'b'), rating('lonely', 10, 'c'), rating('ok', 8, 'd'), rating('ok', 8, 'e')]
    const picks = communityFavourites(ratings, ['seen'])
    expect(picks.map(p => p.video.id)).toEqual(['ok'])
  })

  it('returns nothing for an empty community', () => {
    expect(communityFavourites([])).toEqual([])
  })
})
