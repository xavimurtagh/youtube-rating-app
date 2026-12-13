import { describe, it, expect } from 'vitest'
import { extractVideoId, parseTakeoutText, parseWatchHistory } from '../utils/googleTakeout.js'

const VALID = 'dQw4w9WgXcQ'

describe('extractVideoId', () => {
  it('parses watch, short, embed and /v/ URLs', () => {
    expect(extractVideoId(`https://www.youtube.com/watch?v=${VALID}`)).toBe(VALID)
    expect(extractVideoId(`https://youtu.be/${VALID}`)).toBe(VALID)
    expect(extractVideoId(`https://www.youtube.com/embed/${VALID}`)).toBe(VALID)
    expect(extractVideoId(`https://www.youtube.com/v/${VALID}`)).toBe(VALID)
  })
  it('returns null for non-YouTube or empty URLs', () => {
    expect(extractVideoId('https://example.com/watch?v=abc')).toBeNull()
    expect(extractVideoId('')).toBeNull()
    expect(extractVideoId(null)).toBeNull()
  })
})

describe('parseWatchHistory', () => {
  it('normalizes valid entries and strips the "Watched " prefix', () => {
    const data = [
      {
        title: 'Watched Never Gonna Give You Up',
        titleUrl: `https://www.youtube.com/watch?v=${VALID}`,
        subtitles: [{ name: 'Rick Astley' }],
        time: '2024-01-01T00:00:00Z',
      },
    ]
    const videos = parseWatchHistory(data)
    expect(videos).toHaveLength(1)
    expect(videos[0]).toMatchObject({
      id: VALID,
      title: 'Never Gonna Give You Up',
      channel: 'Rick Astley',
      watchedAt: '2024-01-01T00:00:00Z',
    })
  })

  it('skips entries without a usable video URL or title, and defaults the channel', () => {
    const data = [
      { title: 'No url here' },
      { titleUrl: `https://www.youtube.com/watch?v=${VALID}` }, // no title
      { title: 'Watched Something', titleUrl: 'https://example.com/x' }, // not youtube
      { title: 'Watched Good One', titleUrl: `https://youtu.be/${VALID}` }, // no subtitles
    ]
    const videos = parseWatchHistory(data)
    expect(videos).toHaveLength(1)
    expect(videos[0].title).toBe('Good One')
    expect(videos[0].channel).toBe('Unknown Channel')
  })

  it('returns an empty array for non-array input', () => {
    expect(parseWatchHistory(null)).toEqual([])
    expect(parseWatchHistory({})).toEqual([])
  })
})

describe('parseTakeoutText', () => {
  const cell = (id, title, channel, when) =>
    `<div class="outer-cell"><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">Watched&nbsp;<a href="https://www.youtube.com/watch?v=${id}">${title}</a><br><a href="https://www.youtube.com/channel/UCx">${channel}</a><br>${when}</div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1 mdl-typography--text-right"></div></div>`

  it('reads the HTML Takeout gives by default', () => {
    const html = `<html><body>${cell(VALID, 'Tom &amp; Jerry&#39;s Day', 'Some Channel', 'Jan 5, 2026, 10:12:03 PM GMT')}${cell('abc', 'Not a video', 'x', 'Jan 5, 2026')}<div class="content-cell mdl-cell mdl-typography--body-1">Watched a video that has been removed<br></div></body></html>`
    const videos = parseTakeoutText(html)
    expect(videos).toHaveLength(1)
    expect(videos[0]).toMatchObject({ id: VALID, title: 'Tom & Jerry\'s Day', channel: 'Some Channel' })
    expect(videos[0].watchedAt).toMatch(/^2026-01-0[56]T/)
  })

  it('reads JSON, with or without a byte-order mark', () => {
    const json = JSON.stringify([{ title: 'Watched X', titleUrl: `https://www.youtube.com/watch?v=${VALID}`, time: '2026-01-01T00:00:00Z' }])
    expect(parseTakeoutText(json)[0].id).toBe(VALID)
    expect(parseTakeoutText('﻿' + json)[0].id).toBe(VALID)
  })

  it('says so when the file is something else', () => {
    expect(() => parseTakeoutText('hello')).toThrow(/watch history/)
  })
})
