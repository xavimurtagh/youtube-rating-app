import { describe, it, expect } from 'vitest'
import { firstWeeks } from '../lib/firstWeeks'

const now = new Date('2026-12-22T12:00:00Z')
const ago = (days: number) => new Date(now.getTime() - days * 864e5)
const rated = (userId: string, ...days: number[]) => days.map((d) => ({ userId, ratedAt: ago(d) }))

describe('how newcomers get on', () => {
  it('counts who rated, and who got as far as their picks, among the last 30 days', () => {
    const members = [
      { id: 'none', createdAt: ago(3) },
      { id: 'two', createdAt: ago(3) },
      { id: 'five', createdAt: ago(10) },
      { id: 'old', createdAt: ago(40) },
    ]
    const r = firstWeeks(members, [...rated('two', 3, 3), ...rated('five', 10, 10, 10, 10, 9), ...rated('old', 40, 40, 40, 40, 40)], now)
    expect(r).toMatchObject({ joined: 3, rated: 2, unlocked: 1 })
  })

  it('counts coming back only in the second week, once that week is over', () => {
    const members = [
      { id: 'back', createdAt: ago(20) }, // rated 9 days in
      { id: 'sameWeek', createdAt: ago(20) }, // rated 2 days in
      { id: 'later', createdAt: ago(40) }, // rated 30 days in: too late to count
      { id: 'tooNew', createdAt: ago(9) },
      { id: 'tooOld', createdAt: ago(50) },
    ]
    const r = firstWeeks(members, [...rated('back', 20, 11), ...rated('sameWeek', 18), ...rated('later', 10), ...rated('tooNew', 1), ...rated('tooOld', 42)], now)
    expect(r).toMatchObject({ settled: 3, cameBack: 1 })
  })

  it('copes with nobody', () => {
    expect(firstWeeks([], [], now)).toEqual({ joined: 0, rated: 0, unlocked: 0, settled: 0, cameBack: 0 })
  })
})
