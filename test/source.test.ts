import { describe, it, expect } from 'vitest'
import { normaliseSource, sourceFromSearch, SOURCES } from '../lib/source'

describe('normaliseSource', () => {
  it('keeps the known sources', () => {
    for (const s of SOURCES) expect(normaliseSource(s)).toBe(s)
  })

  it('maps the usual short forms', () => {
    expect(normaliseSource('IG')).toBe('instagram')
    expect(normaliseSource('yt')).toBe('youtube')
    expect(normaliseSource('bsky')).toBe('bluesky')
    expect(normaliseSource('Twitter')).toBe('x')
    expect(normaliseSource('qr')).toBe('print')
  })

  it('turns anything else into other, and nothing into null', () => {
    expect(normaliseSource('my-cool-newsletter-2026')).toBe('other')
    expect(normaliseSource('<script>')).toBe('other')
    expect(normaliseSource('')).toBeNull()
    expect(normaliseSource('   ')).toBeNull()
    expect(normaliseSource(undefined)).toBeNull()
    expect(normaliseSource(42)).toBeNull()
  })
})

describe('sourceFromSearch', () => {
  it('reads utm_source first, then ref', () => {
    expect(sourceFromSearch('?utm_source=tiktok&utm_campaign=poll26')).toBe('tiktok')
    expect(sourceFromSearch('?ref=card')).toBe('card')
    expect(sourceFromSearch('?utm_source=reels&ref=card')).toBe('instagram')
  })

  it('finds nothing in an untagged address', () => {
    expect(sourceFromSearch('')).toBeNull()
    expect(sourceFromSearch('?nominate=abcdefghijk&category=comedy')).toBeNull()
  })
})
