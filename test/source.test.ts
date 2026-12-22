import { describe, it, expect } from 'vitest'
import { campaignFromSearch, normaliseCampaign, normaliseSource, sourceFromSearch, CAMPAIGNS, SOURCES } from '../lib/source'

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

describe('campaigns', () => {
  it('keeps the known campaigns and folds in the obvious spellings', () => {
    for (const c of CAMPAIGNS) expect(normaliseCampaign(c)).toBe(c)
    expect(normaliseCampaign('S-Tier')).toBe('tier')
    expect(normaliseCampaign('doomscrolling')).toBe('instead')
    expect(normaliseCampaign('Christmas')).toBe('pairings')
    expect(normaliseCampaign('tiny-list')).toBe('tiny')
    expect(normaliseCampaign('Hidden Gems')).toBe('gems')
    expect(normaliseCampaign('food')).toBe('menu')
    expect(normaliseCampaign('taste_test')).toBe('taste')
  })

  it('stores any other word as other, and nothing as nothing', () => {
    expect(normaliseCampaign('my-secret-campaign-123')).toBe('other')
    expect(normaliseCampaign('  ')).toBeNull()
    expect(normaliseCampaign(42)).toBeNull()
  })

  it('reads utm_campaign from a query string', () => {
    expect(campaignFromSearch('?utm_source=tiktok&utm_campaign=tier')).toBe('tier')
    expect(campaignFromSearch('?utm_source=tiktok')).toBeNull()
  })
})
