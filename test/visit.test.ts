import { describe, expect, it } from 'vitest'
import { DEFAULT_ROOM } from '../lib/room'
import { STARTER_IDS } from '../lib/starters'
import { tasteMatch } from '../lib/recommend'
import { VISIT_RATINGS, askOrder, compare, packResult, packVisit, unpackVisit, verdict, visitRatings } from '../lib/visit'

const room = { ...DEFAULT_ROOM, name: 'Zoë & Sam', wall: '#a3b48d', view: 'rain' as const }
const scores = (list: number[], from = 0) => list.map((score, i) => ({ id: STARTER_IDS[from + i], score }))

describe('a link to a room', () => {
  it('holds the room, the name and the ratings, and nothing that needs escaping', () => {
    const ratings = scores([10, 9, 8, 8, 7, 1, 5])
    const packed = packVisit({ room, ratings })
    expect(packed).toMatch(/^[\w.%&=-]+$/)
    expect(unpackVisit(`#${packed}`)).toEqual({ room, ratings })
    expect(unpackVisit(`#${packVisit({ room: DEFAULT_ROOM, ratings })}`)).toEqual({ room: DEFAULT_ROOM, ratings })
  })

  it('copes with any name someone might type', () => {
    for (const [typed, read] of [["O'Neil (Jr.)", "O'Neil (Jr.)"], ['🎈 Bo', '🎈 Bo'], ['Bo \ud83c', 'Bo'], ['李小龍', '李小龍']]) {
      const packed = packVisit({ room: { ...room, name: typed }, ratings: scores([9, 9, 9, 9, 9]) })
      expect(packed).toMatch(/^[\w.%&=-]+$/)
      expect(unpackVisit(packed)?.room.name).toBe(read)
    }
  })

  it('stays short enough to send', () => {
    expect(packVisit({ room, ratings: scores(Array(20).fill(10)) }).length).toBeLessThan(220)
  })

  it('takes ids with dashes and underscores, and only ids', () => {
    const ratings = ['J---aiyznGQ', '_OBlgSz8sSM', '0e3GPea1Tyg', 'K_7k3fnxPq0', 'aaaaaaaaaaa'].map((id) => ({ id, score: 10 }))
    expect(unpackVisit(packVisit({ room, ratings }))?.ratings).toEqual(ratings)
  })

  it('is nothing at all when it’s broken, tampered with or too thin', () => {
    const good = packVisit({ room, ratings: scores([9, 9, 9, 9, 9]) })
    for (const bad of ['', '#', '#main', good.replace('rated=', 'rat='), good.slice(0, -1), good.replace(/room=[^&]*/, ''), packVisit({ room, ratings: scores([9, 9]) })])
      expect(unpackVisit(bad)).toBeNull()
    expect(unpackVisit(good.replace(/by=[^&]*/, 'by=%E0%A4%A'))?.room.name).toBe('')
    expect(unpackVisit(good.replace(/by=[^&]*/, `by=${'x'.repeat(90)}`))?.room.name).toHaveLength(24)
    expect(unpackVisit(good.replace(/by=[^&]*/, 'by=a%0A%E2%80%AEb'))?.room.name).toBe('a b')
    const twice = STARTER_IDS.slice(0, 5).concat(STARTER_IDS[0]).map((id) => `${id}9`).join('')
    expect(unpackVisit(good.replace(/rated=.*/, `rated=${twice}`))?.ratings).toHaveLength(5)
  })
})

describe('what a link carries', () => {
  it('starts with the wall, then the least liked, then the best known', () => {
    const rated = scores([6, 7, 9, 2, 10, 9, 8, 8, 7, 7, 7, 7, 7])
    const wall = [rated[4], rated[5], rated[2], rated[7], rated[6]]
    const out = visitRatings(wall, rated)
    expect(out.slice(0, 5)).toEqual(wall)
    expect(out[5]).toEqual(rated[3])
    expect(out[6]).toEqual(rated[0])
    expect(out).toHaveLength(VISIT_RATINGS)
    expect(new Set(out.map((r) => r.id)).size).toBe(VISIT_RATINGS)
  })

  it('asks about the best known first, whatever its place on the wall', () => {
    const other = { id: 'aaaaaaaaaaa', score: 10 }
    expect(askOrder([other, { id: STARTER_IDS[9], score: 9 }, { id: STARTER_IDS[1], score: 8 }])).toEqual([STARTER_IDS[1], STARTER_IDS[9], other.id])
  })
})

describe('comparing two people', () => {
  const theirs = scores([10, 9, 3, 8, 2])
  const mine = (list: (number | null)[]) => new Map(list.flatMap((s, i) => (s == null ? [] : [[STARTER_IDS[i], s] as [string, number]])))

  it('says nothing until three are shared, then uses the one match score', () => {
    expect(compare(theirs, mine([10, 9]))).toMatchObject({ shared: 2, match: null })
    expect(compare(theirs, mine([10, 9, 3])).match).toBe(Math.round(tasteMatch([10, 9, 3], [10, 9, 3]) * 100))
  })

  it('names the strongest agreement and the biggest argument', () => {
    expect(compare(theirs, mine([9, 9, 9, 8, 2]))).toMatchObject({ same: { id: STARTER_IDS[4], loved: false }, apart: { id: STARTER_IDS[2], theirs: 3, mine: 9 } })
    expect(compare(theirs, mine([10, 9, 6, 6, 5]))).toMatchObject({ same: { id: STARTER_IDS[0], loved: true } })
  })

  it('keeps quiet about lukewarm agreement and small differences', () => {
    expect(compare(scores([6, 6, 6]), mine([6, 5, 7]))).toMatchObject({ same: null, apart: null })
  })
})

describe('a result sent back', () => {
  const id = '3f2b8c1e-7a44-4d0e-9b1c-5e6f7a8b9c0d'
  const visit = { room, ratings: scores([10, 9, 8, 8, 7, 1]), from: id }
  const mine = new Map([[STARTER_IDS[0], 9], [STARTER_IDS[2], 10], [STARTER_IDS[5], 7], ['aaaaaaaaaaa', 3]])

  it('holds the room and both sets of scores, and only for the videos asked about', () => {
    const packed = packResult(visit, mine, 'Ana')
    expect(packed).toMatch(/^[\w.%&=-]+$/)
    expect(packed.length).toBeLessThan(330)
    expect(packed.startsWith(packVisit(visit))).toBe(true) // So the sender's browser knows it's theirs.
    expect(unpackVisit(packed)).toEqual({ ...visit, guest: 'Ana', back: [{ id: STARTER_IDS[0], score: 9 }, { id: STARTER_IDS[2], score: 10 }, { id: STARTER_IDS[5], score: 7 }] })
  })

  it('is an ordinary visit when the result is broken or too thin', () => {
    const packed = packVisit(visit)
    for (const back of ['', 'zzz', `${STARTER_IDS[0]}9`, 'aaaaaaaaaaa1bbbbbbbbbbb1ccccccccccc1']) expect(unpackVisit(`${packed}&back=${back}`)).toEqual(visit)
  })

  it('carries an id only if it looks like one', () => {
    expect(packVisit({ ...visit, from: 'x&by=Someone' })).not.toContain('Someone')
    expect(unpackVisit(packVisit(visit).replace(id, '../../api'))?.from).toBeUndefined()
  })

  it('reads right whoever is reading', () => {
    const title = (x: string) => (x === STARTER_IDS[0] ? 'The Egg' : 'Gangnam Style')
    const found = { shared: 3, match: 82, same: { id: STARTER_IDS[0], loved: true }, apart: { id: STARTER_IDS[5], theirs: 1, mine: 8 } }
    const say = (seat: 'guest' | 'owner' | null, owner = 'Sam', guest = 'Ana') => verdict(found, { owner, guest, seat, title })
    expect(say('guest')).toEqual({ heading: 'You and Sam: an 82% taste match.', lines: ['You both loved The Egg.', 'Don’t bring up Gangnam Style: you gave it an 8, Sam gave it a 1.'] })
    expect(say('owner')).toEqual({ heading: 'You and Ana: an 82% taste match.', lines: ['You both loved The Egg.', 'Don’t bring up Gangnam Style: you gave it a 1, Ana gave it an 8.'] })
    expect(say(null)).toEqual({ heading: 'Sam and Ana: an 82% taste match.', lines: ['They both loved The Egg.', 'Don’t bring up Gangnam Style: Sam gave it a 1, Ana gave it an 8.'] })
    expect(say(null, '', '').heading).toBe('Two friends: an 82% taste match.')
    expect(say('owner', 'Sam', '').lines[1]).toBe('Don’t bring up Gangnam Style: you gave it a 1, they gave it an 8.')
  })
})
