import { describe, it, expect } from 'vitest'
import { rankSimilar, similarReason } from '../lib/similar'

const r = (userId: string, videoId: string, score: number) => ({ userId, videoId, score })

describe('rankSimilar', () => {
  it('ranks what the fans also loved, most fans first', () => {
    const out = rankSimilar([
      r('a', 'x', 9), r('b', 'x', 8), r('c', 'x', 10),
      r('a', 'y', 10), r('b', 'y', 10),
      r('a', 'z', 6), r('b', 'z', 7), r('c', 'z', 5),
    ])
    expect(out.map((s) => [s.videoId, s.fans, s.average])).toEqual([
      ['x', 3, 9],
      ['y', 2, 10],
    ])
  })

  it('leaves out excluded videos and anything only one person loved', () => {
    const out = rankSimilar([r('a', 'x', 9), r('b', 'x', 9), r('a', 'solo', 10)], { exclude: new Set(['x']) })
    expect(out).toEqual([])
  })

  it('counts each person once', () => {
    expect(rankSimilar([r('a', 'x', 9), r('a', 'x', 9)], { minFans: 1 })[0].fans).toBe(1)
  })
})

describe('similarReason', () => {
  it('says how many, without naming anyone', () => {
    expect(similarReason(4)).toBe('4 people who loved this also loved it')
    expect(similarReason(1)).toBe('Someone who loved this also loved it')
  })
})
