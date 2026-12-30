import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BRAND } from '../lib/brand'

describe('the name', () => {
  it('is the same on a phone’s home screen as in the app', () => {
    const manifest = JSON.parse(readFileSync('public/site.webmanifest', 'utf8'))
    expect([manifest.name, manifest.short_name]).toEqual([BRAND.name, BRAND.name])
  })

  it('keeps YouTube out of it, as its branding rules ask', () => {
    expect(BRAND.name).not.toMatch(/youtube|yt|tube/i)
  })
})
