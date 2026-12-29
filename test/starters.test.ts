import { describe, it, expect } from 'vitest'
import { OTHERS_MAX, STARTERS, STARTER_IDS, STARTER_TOPICS, UNLOCK, cleanOthers, cleanTrial, housePicks, packTrial, shelfOrder, unpackTrial } from '../lib/starters'

const topicOf = (id: string) => STARTERS.find((s) => s.id === id)!.topic
const byTopic = (t: string) => STARTERS.filter((s) => s.topic === t).map((s) => s.id)

describe('the starter shelf', () => {
  it('has real-looking ids, once each, and plenty of every kind', () => {
    expect(new Set(STARTER_IDS).size).toBe(STARTER_IDS.length)
    for (const id of STARTER_IDS) expect(id).toMatch(/^[\w-]{11}$/)
    for (const t of STARTER_TOPICS) expect(byTopic(t).length).toBeGreaterThanOrEqual(8)
    expect(STARTERS.filter((s) => s.gem).length).toBeGreaterThanOrEqual(30)
  })

  it('opens with a mix of kinds', () => {
    expect(new Set(shelfOrder(STARTER_IDS, [], []).slice(0, UNLOCK).map(topicOf)).size).toBe(UNLOCK)
  })
})

describe('what comes next', () => {
  it('never asks twice, and leaves out what we don’t hold', () => {
    const [a, b, c, d] = STARTER_IDS
    expect(shelfOrder([a, b, c, d, 'notashelfid'], [a], [c])).not.toContain(a)
    expect(shelfOrder([a, b, c, d, 'notashelfid'], [a], [c]).sort()).toEqual([b, d].sort())
  })

  it('asks less about a kind they haven’t been watching', () => {
    const classics = byTopic('classic')
    const next = (unseen: string[]) => shelfOrder(STARTER_IDS, [], unseen).slice(0, 12).filter((id) => topicOf(id) === 'classic').length
    expect(next(classics.slice(0, 3))).toBeLessThan(next([]))
  })

  it('asks sooner about a kind they know', () => {
    const music = byTopic('music')
    const place = (seen: string[]) => shelfOrder(STARTER_IDS, seen, []).findIndex((id) => id === music[4])
    expect(place(music.slice(0, 4))).toBeLessThan(place([]) - 4)
  })
})

describe('ratings from before signing in', () => {
  const [a, b] = STARTER_IDS

  it('keeps only whole scores, 1 to 10, for videos on the shelf', () => {
    expect(
      cleanTrial([
        { videoId: a, score: 9 },
        { videoId: b, score: 11 },
        { videoId: b, score: 7.5 },
        { videoId: 'aaaaaaaaaaa', score: 8 },
        { videoId: b, score: '8' },
        null,
        a,
      ])
    ).toEqual([{ videoId: a, score: 9 }])
    expect(cleanTrial('nope')).toEqual([])
    expect(cleanTrial({ length: 3 })).toEqual([])
  })

  it('keeps a few ratings of other videos apart, checked the same way', () => {
    const id = (i: number) => `other-${String(i).padStart(5, '0')}`
    expect(cleanOthers([{ videoId: id(1), score: 9 }, { videoId: STARTER_IDS[0], score: 9 }, { videoId: 'short', score: 9 }, { videoId: id(2), score: 0 }, null])).toEqual([{ videoId: id(1), score: 9 }])
    expect(cleanOthers(Array.from({ length: 50 }, (_, i) => ({ videoId: id(i), score: 5 })))).toHaveLength(OTHERS_MAX)
    expect(cleanOthers({})).toEqual([])
  })

  it('travels in a link and back, whatever the ids contain', () => {
    const all = STARTER_IDS.map((videoId, i) => ({ videoId, score: (i % 10) + 1 }))
    const packed = packTrial(all)
    expect(encodeURI(packed)).toBe(packed)
    expect(unpackTrial(`#kept=${packed}`)).toEqual(all)
  })

  it('ignores anything else after the #', () => {
    for (const h of ['', '#', '#main', '#kept=', '#kept=<script>', '#kept=abc.9', `#kept=${a}.99`]) expect(unpackTrial(h)).toEqual([])
  })
})

describe('hand-picked videos while there are few members', () => {
  it('leaves out what’s rated or waved away, and the merely famous', () => {
    const [first, second] = housePicks([], new Set())
    const next = housePicks([{ videoId: first.id, score: 9 }], new Set([second.id])).map((p) => p.id)
    expect(next).not.toContain(first.id)
    expect(next).not.toContain(second.id)
    expect(next.every((id) => STARTERS.find((s) => s.id === id)!.gem)).toBe(true)
  })

  it('leans to what they liked, without five of the same', () => {
    const music = byTopic('music').slice(0, 3).map((videoId) => ({ videoId, score: 10 }))
    const clever = byTopic('clever').slice(0, 2).map((videoId) => ({ videoId, score: 2 }))
    const five = housePicks([...music, ...clever], new Set()).slice(0, 5)
    expect(topicOf(five[0].id)).toBe('music')
    expect(five[0].liked).toBe('music')
    expect(five.filter((p) => topicOf(p.id) === 'music').length).toBeLessThan(4)
    expect(five.some((p) => topicOf(p.id) === 'clever')).toBe(false)
  })

  it('only says they liked a kind if they did', () => {
    const [videoId] = byTopic('funny')
    const funny = (score: number) => housePicks([{ videoId, score }], new Set()).find((p) => topicOf(p.id) === 'funny')!.liked
    expect(funny(9)).toBe('funny')
    expect(funny(6)).toBeNull()
  })
})
