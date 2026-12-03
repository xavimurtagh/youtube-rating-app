import { describe, it, expect } from 'vitest'
import { cleanVideoId, getYouTubeUrl, directVideoId, decodeEntities } from '../utils/videoUtils.js'

const VALID = 'dQw4w9WgXcQ'

describe('cleanVideoId', () => {
  it('passes through a bare valid id', () => {
    expect(cleanVideoId(VALID)).toBe(VALID)
  })
  it('extracts from Shorts and live links', () => {
    expect(cleanVideoId(`https://youtube.com/shorts/${VALID}?si=abc`)).toBe(VALID)
    expect(cleanVideoId(`https://www.youtube.com/live/${VALID}`)).toBe(VALID)
  })
  it('extracts from a full watch URL', () => {
    expect(cleanVideoId(`https://www.youtube.com/watch?v=${VALID}`)).toBe(VALID)
  })
  it('extracts from a watch URL with extra params', () => {
    expect(cleanVideoId(`https://www.youtube.com/watch?v=${VALID}&t=30s&list=abc`)).toBe(VALID)
  })
  it('extracts from a youtu.be short URL', () => {
    expect(cleanVideoId(`https://youtu.be/${VALID}`)).toBe(VALID)
  })
  it('extracts from an embed URL', () => {
    expect(cleanVideoId(`https://www.youtube.com/embed/${VALID}`)).toBe(VALID)
  })
  it('takes the first id from a comma-joined value', () => {
    expect(cleanVideoId(`${VALID},someOtherId`)).toBe(VALID)
  })
  it('returns null for invalid or empty input', () => {
    expect(cleanVideoId('abc')).toBeNull()
    expect(cleanVideoId('')).toBeNull()
    expect(cleanVideoId(null)).toBeNull()
    expect(cleanVideoId(undefined)).toBeNull()
    expect(cleanVideoId('toolongtobeanid12345')).toBeNull()
  })
})

describe('getYouTubeUrl', () => {
  it('builds a canonical watch URL', () => {
    expect(getYouTubeUrl(`https://youtu.be/${VALID}`)).toBe(`https://www.youtube.com/watch?v=${VALID}`)
  })
  it('returns null for invalid input', () => {
    expect(getYouTubeUrl('nope')).toBeNull()
  })
})

describe('directVideoId', () => {
  it('accepts only already-valid ids', () => {
    expect(directVideoId(VALID)).toBe(VALID)
    expect(directVideoId('short')).toBeNull()
    expect(directVideoId(12345)).toBeNull()
  })
})

describe('decodeEntities', () => {
  it('turns YouTube search escapes back into text', () => {
    expect(decodeEntities('UPDATES - What&#39;s next? Did I quit booze &amp; smartphone?')).toBe("UPDATES - What's next? Did I quit booze & smartphone?")
    expect(decodeEntities('&quot;Hi&quot; &lt;3 &#x2764;')).toBe('"Hi" <3 ❤')
  })
  it('leaves plain text and unknown names alone', () => {
    expect(decodeEntities('Fish & chips')).toBe('Fish & chips')
    expect(decodeEntities('&bogus;')).toBe('&bogus;')
    expect(decodeEntities(null)).toBe(null)
  })
})
