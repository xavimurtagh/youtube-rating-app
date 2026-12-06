import { describe, it, expect } from 'vitest'
import { busiestMonth, channelOfYear, cleanYear, earlyCalls, hotTake, moodOfYear, raterType, topOfYear, type Crowd } from '../lib/year'

const r = (videoId: string, score: number, extra: Record<string, unknown> = {}) => ({ videoId, score, ratedAt: '2026-03-01T00:00:00Z', ...extra })

describe('raterType', () => {
  it('tells raters apart by average and range', () => {
    expect(raterType([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).key).toBe('full-range')
    expect(raterType([9, 9, 8, 10, 9]).key).toBe('generous')
    expect(raterType([4, 5, 6, 5, 3]).key).toBe('tough')
    expect(raterType([7, 7, 7, 6, 7, 7]).key).toBe('steady')
    expect(raterType([3, 9, 6]).key).toBe('honest')
  })
})

describe('hotTake', () => {
  const crowd = new Map<string, Crowd>([
    ['a', { count: 10, average: 8.2, before: 3 }],
    ['b', { count: 2, average: 9, before: 0 }],
    ['c', { count: 5, average: 6, before: 0 }],
  ])
  it('finds the widest disagreement with enough other ratings', () => {
    const h = hotTake([r('a', 3), r('b', 1), r('c', 7)], crowd)
    expect(h).toMatchObject({ videoId: 'a', yours: 3, theirs: 8.2, count: 10 })
  })
  it('stays quiet when nobody disagreed much', () => {
    expect(hotTake([r('c', 7)], crowd)).toBeNull()
  })
})

describe('earlyCalls', () => {
  it('keeps loved videos you were among the first to rate, that others then liked', () => {
    const crowd = new Map<string, Crowd>([
      ['early', { count: 9, average: 8.4, before: 1 }],
      ['late', { count: 9, average: 8.4, before: 6 }],
      ['flop', { count: 9, average: 5, before: 0 }],
    ])
    expect(earlyCalls([r('early', 9), r('late', 9), r('flop', 9)], crowd).map((e) => e.videoId)).toEqual(['early'])
  })
})

describe('the rest', () => {
  it('picks a channel rated at least twice', () => {
    expect(channelOfYear([r('a', 9, { channel: 'X' }), r('b', 7, { channel: 'X' }), r('c', 10, { channel: 'Y' })])).toEqual({ channel: 'X', count: 2, average: 8 })
    expect(channelOfYear([r('a', 9, { channel: 'X' })])).toBeNull()
  })
  it('lists 10s when there are any, else 8s and up', () => {
    expect(topOfYear([r('a', 10), r('b', 9), r('c', 10)]).map((t) => t.videoId)).toEqual(['a', 'c'])
    expect(topOfYear([r('a', 7), r('b', 9), r('c', 8)]).map((t) => t.videoId)).toEqual(['b', 'c'])
  })
  it('finds the busiest month and the most-tagged mood', () => {
    expect(busiestMonth([r('a', 5, { ratedAt: '2026-10-02' }), r('b', 5, { ratedAt: '2026-10-09' }), r('c', 5, { ratedAt: '2026-10-20' }), r('d', 5)])).toEqual({ month: 9, count: 3 })
    expect(moodOfYear(['funny', 'calming', 'funny'])).toEqual({ mood: 'funny', count: 2 })
    expect(moodOfYear(['funny'])).toBeNull()
  })
  it('only accepts years the site has been running', () => {
    const now = new Date('2027-01-10T00:00:00Z')
    expect(cleanYear('2026', now)).toBe(2026)
    expect(cleanYear('2031', now)).toBe(2027)
    expect(cleanYear('nonsense', now)).toBe(2027)
  })
})
