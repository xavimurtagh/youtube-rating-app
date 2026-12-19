import { describe, it, expect } from 'vitest'
import { canViewList, cleanLayout, cleanListTitle, cleanListNote, cleanTier, groupByTier, listOwnerName, moveWithinTier, sameIds, LIST_TITLE_MAX } from '../lib/lists'

describe('list text', () => {
  it('makes titles one capped line, and empty means none', () => {
    expect(cleanListTitle('  Rainy\nSunday  ')).toBe('Rainy Sunday')
    expect(cleanListTitle('x'.repeat(200))).toHaveLength(LIST_TITLE_MAX)
    expect(cleanListTitle('   ')).toBeNull()
    expect(cleanListNote(null)).toBeNull()
  })
})

describe('canViewList', () => {
  const owner = { id: 'u1' }
  const other = { id: 'u2' }
  const pub = { userId: 'u1', isPublic: true, hiddenAt: null }
  const priv = { userId: 'u1', isPublic: false, hiddenAt: null }
  const hidden = { userId: 'u1', isPublic: true, hiddenAt: new Date() }

  it('shows a public list to anyone, signed in or not', () => {
    expect(canViewList(pub, other)).toBe(true)
    expect(canViewList(pub, null)).toBe(true)
  })
  it('keeps a private list to its owner', () => {
    expect(canViewList(priv, owner)).toBe(true)
    expect(canViewList(priv, other)).toBe(false)
    expect(canViewList(priv, null)).toBe(false)
  })
  it('hides a taken-down list from everyone but its owner and admins', () => {
    expect(canViewList(hidden, other)).toBe(false)
    expect(canViewList(hidden, owner)).toBe(true)
    expect(canViewList(hidden, other, { admin: true })).toBe(true)
  })
})

describe('listOwnerName', () => {
  it('names the owner only if their profile is public', () => {
    expect(listOwnerName({ name: 'Sam Reed', publicProfile: true }, false)).toBe('Sam Reed')
    expect(listOwnerName({ name: 'Sam Reed', publicProfile: false }, false)).toBeNull()
    expect(listOwnerName({ name: 'Sam Reed', publicProfile: false }, true)).toBe('Sam Reed')
  })
})

describe('sameIds', () => {
  it('accepts a reordering of the same ids', () => {
    expect(sameIds(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b'])
  })
  it('refuses anything that adds, drops or repeats', () => {
    expect(sameIds(['a', 'b'], ['a', 'a'])).toBeNull()
    expect(sameIds(['a', 'b'], ['a', 'c'])).toBeNull()
    expect(sameIds(['a', 'b'], ['a'])).toBeNull()
    expect(sameIds(['a'], 'a')).toBeNull()
  })
})

describe('tier lists', () => {
  it('knows the two layouts and nothing else', () => {
    expect(cleanLayout('tiers')).toBe('tiers')
    expect(cleanLayout('ranked')).toBe('ranked')
    expect(cleanLayout('grid')).toBeNull()
    expect(cleanLayout(1)).toBeNull()
  })

  it('takes S to D in either case, null to unplace, and refuses the rest', () => {
    expect(cleanTier('s')).toBe('S')
    expect(cleanTier(' D ')).toBe('D')
    expect(cleanTier(null)).toBeNull()
    expect(cleanTier('')).toBeNull()
    expect(cleanTier('F')).toBeUndefined()
    expect(cleanTier('SS')).toBeUndefined()
    expect(cleanTier(3)).toBeUndefined()
  })

  const items = [
    { videoId: 'a', tier: 'B' },
    { videoId: 'b', tier: 'S' },
    { videoId: 'c', tier: null },
    { videoId: 'd', tier: 'B' },
    { videoId: 'e', tier: 'S' },
  ]

  it('groups S first, keeps list order inside a tier, and puts the unplaced last', () => {
    const groups = groupByTier(items)
    expect(groups.map((g) => g.tier)).toEqual(['S', 'B', null])
    expect(groups[0].items.map((i) => i.videoId)).toEqual(['b', 'e'])
    expect(groups[1].items.map((i) => i.videoId)).toEqual(['a', 'd'])
    expect(groups[2].items.map((i) => i.videoId)).toEqual(['c'])
    expect(groupByTier([])).toEqual([])
  })

  it('moves a video only within its own tier', () => {
    // 'd' is the second B: up swaps it with 'a', jumping over 'b' and 'c'.
    expect(moveWithinTier(items, 3, -1)).toEqual(['d', 'b', 'c', 'a', 'e'])
    expect(moveWithinTier(items, 3, 1)).toBeNull()
    expect(moveWithinTier(items, 1, 1)).toEqual(['a', 'e', 'c', 'd', 'b'])
    expect(moveWithinTier(items, 2, -1)).toBeNull()
    expect(moveWithinTier(items, 9, 1)).toBeNull()
  })
})
