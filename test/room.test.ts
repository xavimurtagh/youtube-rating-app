import { describe, expect, it } from 'vitest'
import { DEFAULT_ROOM, WALLS, cleanRoom, isPale, lookFrom, packRoom, roomTitle, sleeveTitle, sleeves, toggleThing, unpackRoom } from '../lib/room'
import { packTrial, unpackTrial } from '../lib/starters'

describe('a room', () => {
  it('falls back to the default for anything that isn’t ours', () => {
    expect(cleanRoom(null)).toEqual(DEFAULT_ROOM)
    expect(cleanRoom({ wall: 'url(x)', view: 'constructor', pet: 'toString', things: ['bomb', 'cake', 'cake'], name: 7 })).toEqual({
      ...DEFAULT_ROOM,
      things: ['cake'],
    })
  })

  it('keeps an empty desk empty, and a name short', () => {
    expect(cleanRoom({ things: [] }).things).toEqual([])
    expect(cleanRoom({ name: `  ${'x'.repeat(60)}` }).name).toHaveLength(24)
  })

  it('holds three things: a fourth replaces the oldest', () => {
    expect(toggleThing(['guitar', 'ramen', 'planet'], 'cake')).toEqual(['ramen', 'planet', 'cake'])
    expect(toggleThing(['guitar', 'ramen'], 'cake')).toEqual(['guitar', 'ramen', 'cake'])
    expect(toggleThing(['guitar', 'ramen'], 'guitar')).toEqual(['ramen'])
  })

  it('travels in a link beside the ratings, without the name', () => {
    const room = { ...DEFAULT_ROOM, name: 'Alex', wall: WALLS[4].hex, pet: 'owl' as const, things: ['cake' as const] }
    const ratings = [{ videoId: 'dQw4w9WgXcQ', score: 9 }]
    const hash = `#kept=${packTrial(ratings)}&room=${packRoom(room)}`
    expect(hash).not.toContain('Alex')
    expect(unpackRoom(hash)).toEqual({ ...room, name: '' })
    expect(unpackTrial(hash)).toEqual(ratings)
    expect(unpackRoom(`#room=${packRoom({ ...room, things: [] })}`)?.things).toEqual([])
    expect(unpackRoom('#room=<script>')).toBeNull()
    expect(unpackRoom('#room=9.sunset.cat.cake')?.wall).toBe(DEFAULT_ROOM.wall)
  })

  it('is named after its owner', () => {
    expect(roomTitle('Jess')).toBe('Jess’s room')
    expect(roomTitle(' ')).toBe('My room')
  })
})

describe('the wall', () => {
  it('shows the five highest, newest first among equals', () => {
    const rated = [5, 9, 7, 9, 10, 3].map((score, i) => ({ id: String(i), title: `v${i}`, score }))
    expect(sleeves(rated).map((r) => r.id)).toEqual(['4', '3', '1', '2', '0'])
  })

  it('shortens titles for a sleeve', () => {
    expect(sleeveTitle('Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)')).toBe('Rick Astley - Never Gonna Give You Up')
    expect(sleeveTitle('Anderson .Paak & The Free Nationals: NPR Music Tiny Desk Concert | Live')).toBe('Anderson .Paak & The Free Nationals: NPR…')
    expect(sleeveTitle('PSY - GANGNAM STYLE(강남스타일) M/V')).toBe('PSY - GANGNAM STYLE')
    expect(sleeveTitle('(1994)')).toBe('(1994)')
  })

  it('knows which walls take dark ink', () => {
    expect(isPale('#f0e2cc')).toBe(true)
    expect(isPale('#48587e')).toBe(false)
  })
})

describe('the look', () => {
  it('is read from its cookie and nothing else', () => {
    expect(lookFrom('a=1; matinee_look=plain; b=2')).toBe('plain')
    expect(lookFrom('matinee_look=room')).toBe('room')
    expect(lookFrom('xmatinee_look=room')).toBeNull()
    expect(lookFrom('matinee_look=other')).toBeNull()
    expect(lookFrom(undefined)).toBeNull()
  })
})
