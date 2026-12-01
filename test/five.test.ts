import { describe, it, expect } from 'vitest'
import { cleanNote, creatorsFromRatings, fiveHeading, fiveYear, parseFiveInput, NOTE_MAX } from '../lib/five'

describe('parseFiveInput', () => {
  it('keeps valid ids in order, drops repeats, and cleans notes', () => {
    const r = parseFiveInput({
      videos: [{ videoId: 'aaaaaaaaaaa', note: '  the one  ' }, { videoId: 'bbbbbbbbbbb' }, { videoId: 'aaaaaaaaaaa' }],
      creators: ['ccccccccccc'],
    })
    expect(r.ok).toBe(true)
    if (!r.ok || !r.value) return
    expect(r.value.videos).toEqual([
      { videoId: 'aaaaaaaaaaa', note: 'the one' },
      { videoId: 'bbbbbbbbbbb', note: null },
    ])
    expect(r.value.creators).toEqual([{ videoId: 'ccccccccccc', note: null }])
  })

  it('refuses more than five, or a bad id', () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ videoId: `vid0000000${i}` }))
    expect(parseFiveInput({ videos: six }).ok).toBe(false)
    expect(parseFiveInput({ videos: [{ videoId: 'nope' }] }).ok).toBe(false)
    expect(parseFiveInput({ videos: 'aaaaaaaaaaa' }).ok).toBe(false)
  })

  it('treats a missing list as empty', () => {
    const r = parseFiveInput({})
    expect(r.ok && r.value).toEqual({ videos: [], creators: [] })
  })
})

describe('cleanNote', () => {
  it('makes one capped line, and empty means none', () => {
    expect(cleanNote('a\nb\tc')).toBe('a b c')
    expect(cleanNote('x'.repeat(200))).toHaveLength(NOTE_MAX)
    expect(cleanNote('   ')).toBeNull()
    expect(cleanNote(7)).toBeNull()
  })
})

describe('headings', () => {
  it('names the year just ending, so January still means last year', () => {
    expect(fiveYear(new Date('2026-12-01T12:00:00Z'))).toBe(2026)
    expect(fiveYear(new Date('2027-01-20T12:00:00Z'))).toBe(2026)
    expect(fiveYear(new Date('2027-02-02T12:00:00Z'))).toBe(2027)
    expect(fiveHeading('year', new Date('2026-12-01T12:00:00Z'))).toEqual(['My 2026', 'in five'])
    expect(fiveHeading('five')).toEqual(['My', 'five'])
  })
})

describe('creatorsFromRatings', () => {
  it('groups by channel, holds each by your best-rated video, most-rated first', () => {
    const out = creatorsFromRatings([
      { videoId: 'a1', score: 7, channel: 'Folding Ideas', channelId: 'UC1' },
      { videoId: 'a2', score: 10, channel: 'Folding Ideas', channelId: 'UC1' },
      { videoId: 'b1', score: 9, channel: 'KEXP', channelId: null },
      { videoId: 'b2', score: 8, channel: 'kexp', channelId: null },
      { videoId: 'c1', score: 6, channel: '', channelId: null },
    ])
    expect(out.map((c) => [c.name, c.videoId, c.count, c.average])).toEqual([
      ['Folding Ideas', 'a2', 2, 8.5],
      ['KEXP', 'b1', 2, 8.5],
    ])
  })
})
