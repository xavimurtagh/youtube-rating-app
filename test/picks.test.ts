import { describe, it, expect } from 'vitest'
import { chooseDay, localDay, pickDay, LEAD, PICKS_PER_DAY, type PastPick } from '../lib/picks'

const videos = (n: number) => Array.from({ length: n }, (_, i) => `v${i + 1}`)
const date = (n: number) => new Date(Date.UTC(2026, 11, 20 + n)).toISOString().slice(0, 10)

/** What pickStore remembers after a day's picks are chosen. */
function remember(past: PastPick[], picks: string[], day: string): PastPick[] {
  const by = new Map(past.map((p) => [p.videoId, p]))
  picks.forEach((videoId, place) => {
    by.set(videoId, { videoId, day, place, ledOn: place < LEAD ? day : by.get(videoId)?.ledOn ?? null })
  })
  return [...by.values()]
}

/** The leading picks on each of `days` days in a row. */
function run(ranked: string[], days: number) {
  let past: PastPick[] = []
  const leads: string[][] = []
  for (let i = 0; i < days; i++) {
    const picks = chooseDay(ranked, past, date(i))
    past = remember(past, picks, date(i))
    leads.push(picks.slice(0, LEAD))
  }
  return leads
}

describe('chooseDay', () => {
  it('starts with the best', () => {
    expect(chooseDay(videos(30), [], date(0))).toEqual(videos(PICKS_PER_DAY))
  })

  it('leads with something new each day, for as long as there is something', () => {
    const leads = run(videos(60), 12)
    expect(new Set(leads.flat()).size).toBe(60)
    expect(leads[1]).toEqual(['v6', 'v7', 'v8', 'v9', 'v10'])
  })

  it('with few to choose from, brings back what led longest ago, never yesterday’s first', () => {
    const leads = run(videos(12), 6)
    for (let i = 1; i < leads.length; i++) {
      expect(leads[i][0]).not.toBe(leads[i - 1][0])
      expect(leads[i].filter((v) => leads[i - 1].includes(v)).length).toBe(0)
    }
  })

  it('works with very few, and with none', () => {
    expect(run(videos(3), 2).map((l) => l.length)).toEqual([3, 3])
    expect(chooseDay([], [], date(0))).toEqual([])
  })

  it('stays put within a day, even if the ranking changes', () => {
    const picks = chooseDay(videos(30), [], date(0))
    const past = remember([], picks, date(0))
    expect(chooseDay([...videos(30)].reverse(), past, date(0))).toEqual(picks)
  })

  it('drops what has been dealt with today, and tops up only when few are left', () => {
    const past = remember([], chooseDay(videos(30), [], date(0)), date(0))
    const without = (gone: string[]) => videos(30).filter((v) => !gone.includes(v))
    expect(chooseDay(without(['v2', 'v3']), past, date(0))).toEqual(['v1', ...videos(12).slice(3)])
    expect(chooseDay(without(videos(9)), past, date(0))).toEqual(['v10', 'v11', 'v12', 'v13', 'v14'])
  })
})

describe('pickDay', () => {
  const now = new Date('2026-12-22T23:30:00Z')
  it('uses the member’s own date', () => {
    expect(pickDay('2026-12-23', now)).toBe('2026-12-23') // already tomorrow in Madrid
    expect(pickDay('2026-12-21', now)).toBe('2026-12-21')
  })
  it('ignores a date that isn’t today anywhere', () => {
    for (const bad of ['2026-12-25', '2025-12-22', '2026-13-99', 'tomorrow', undefined, ['2026-12-22']]) {
      expect(pickDay(bad, now)).toBe('2026-12-22')
    }
  })
  it('localDay is a plain date', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
