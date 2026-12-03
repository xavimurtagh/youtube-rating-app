import { describe, it, expect } from 'vitest'
import { canViewList, cleanListTitle, cleanListNote, listOwnerName, sameIds, LIST_TITLE_MAX } from '../lib/lists'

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
