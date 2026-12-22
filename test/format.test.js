import { describe, it, expect } from 'vitest'
import { describeReason, withArticle, formatDuration, spelled, plural, stillUrls, durationSeconds, minutesLabel, runningTime } from '../lib/format.js'

describe('withArticle', () => {
  it('uses "an" for numbers read with a leading vowel sound', () => {
    expect(withArticle(8)).toBe('an 8')
    expect(withArticle(8.4)).toBe('an 8.4')
    expect(withArticle(82)).toBe('an 82')
    expect(withArticle(11)).toBe('an 11')
    expect(withArticle(18)).toBe('an 18')
  })
  it('uses "a" otherwise', () => {
    expect(withArticle(9)).toBe('a 9')
    expect(withArticle(7.5)).toBe('a 7.5')
    expect(withArticle(91)).toBe('a 91')
  })
})

describe('describeReason', () => {
  it('names the most influential similar user', () => {
    const s = describeReason({
      because: { kind: 'neighbour', name: 'Sam', similarity: 82, rating: 9 },
      recommenderCount: 3,
      avgRating: 8.7,
    })
    expect(s).toBe('Sam, your 82% taste match, gave it a 9. Two others like you rated it highly too.')
  })
  it('keeps to one sentence in the short form', () => {
    const s = describeReason(
      { because: { kind: 'neighbour', name: 'Sam', similarity: 82, rating: 9 }, recommenderCount: 3 },
      { short: true }
    )
    expect(s).toBe('Sam, your 82% taste match, gave it a 9.')
  })
  it('never names someone whose profile is private', () => {
    const s = describeReason(
      { because: { kind: 'neighbour', name: null, similarity: 82, rating: null }, recommenderCount: 1 },
      { short: true }
    )
    expect(s).toBe('Someone with an 82% taste match rated it highly.')
  })
  it('omits the "others" clause when only one person recommended it', () => {
    const s = describeReason({ because: { kind: 'neighbour', name: 'Ana', similarity: 64, rating: 10 }, recommenderCount: 1 })
    expect(s).toBe('Ana, your 64% taste match, gave it a 10.')
  })
  it('explains category, channel and community picks without repeating the score', () => {
    expect(describeReason({ because: { kind: 'category', category: 'Education' }, avgRating: 8.9 })).toBe(
      'You rate Education videos highly.'
    )
    expect(describeReason({ because: { kind: 'channel', channel: 'Kurzgesagt' }, avgRating: 9.1 })).toBe(
      'You rate Kurzgesagt highly.'
    )
    expect(describeReason({ source: 'popular', avgRating: 9.3, recommenderCount: 14 })).toBe(
      'A favourite with people here.'
    )
  })
  it('doesn’t call one person’s rating a favourite', () => {
    expect(describeReason({ because: { kind: 'community' }, recommenderCount: 1 })).toBe('Someone here rated it highly.')
  })
  it('falls back to the server reason', () => {
    expect(describeReason({ reason: 'Plain text' })).toBe('Plain text')
    expect(describeReason(null)).toBe('')
  })
})

describe('formatDuration', () => {
  it('formats ISO 8601 durations', () => {
    expect(formatDuration('PT8M31S')).toBe('8:31')
    expect(formatDuration('PT1H2M3S')).toBe('1:02:03')
    expect(formatDuration('PT45S')).toBe('0:45')
    expect(formatDuration(null)).toBeNull()
  })
})

describe('spelled / plural', () => {
  it('spells small numbers and capitalises on request', () => {
    expect(spelled(12)).toBe('twelve')
    expect(spelled(3, { capital: true })).toBe('Three')
    expect(spelled(42)).toBe('42')
  })
  it('pluralises', () => {
    expect(plural(1, 'rating')).toBe('1 rating')
    expect(plural(5, 'watch', 'watches')).toBe('5 watches')
  })
})

describe('stillUrls', () => {
  it('tries the best size first and falls back', () => {
    expect(stillUrls('dQw4w9WgXcQ', 'lg')[0]).toContain('/maxresdefault.jpg')
    expect(stillUrls('dQw4w9WgXcQ', 'lg').at(-1)).toContain('/hqdefault.jpg')
    expect(stillUrls('dQw4w9WgXcQ', 'sm')[0]).toContain('/mqdefault.jpg')
  })
})

describe('durationSeconds / minutesLabel / runningTime', () => {
  it('reads ISO 8601 lengths', () => {
    expect(durationSeconds('PT18M40S')).toBe(1120)
    expect(durationSeconds('PT2H18M17S')).toBe(8297)
    expect(durationSeconds('P1DT1S')).toBe(86401)
    expect(durationSeconds('nonsense')).toBeNull()
    expect(durationSeconds(null)).toBeNull()
  })
  it('says a length the way people do', () => {
    expect(minutesLabel(20)).toBe('1 min')
    expect(minutesLabel(17 * 60 + 4)).toBe('17 min')
    expect(minutesLabel(110 * 60)).toBe('1 h 50')
    expect(minutesLabel(61 * 60)).toBe('1 h 01')
    expect(minutesLabel(120 * 60)).toBe('2 h')
    expect(minutesLabel(null)).toBeNull()
  })
  it('totals a running time', () => {
    expect(runningTime(52 * 60)).toBe('52 min')
    expect(runningTime(272 * 60)).toBe('4 h 32 min')
    expect(runningTime(180 * 60)).toBe('3 h')
  })
})

describe('describeReason for hand-picked videos', () => {
  it('says it was chosen by us, and why when they liked that kind', () => {
    expect(describeReason({ because: { kind: 'house', liked: 'music' } })).toBe('Hand-picked, because you liked the music.');
    expect(describeReason({ because: { kind: 'house', liked: null } })).toBe('Hand-picked by us.');
  });
});
