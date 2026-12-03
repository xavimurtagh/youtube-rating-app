import { describe, it, expect } from 'vitest'
import { fold, icsText, pollCalendar } from '../lib/calendar'
import { POLLS } from '../lib/polls'

describe('pollCalendar', () => {
  const ics = pollCalendar(POLLS[0], { name: 'The Matinee Poll', origin: 'https://example.com', now: Date.UTC(2026, 11, 1) })

  it('holds the four dates people want reminding of', () => {
    expect(ics).toContain('DTSTART;VALUE=DATE:20270103') // last day to nominate
    expect(ics).toContain('DTSTART;VALUE=DATE:20270104') // voting opens
    expect(ics).toContain('DTSTART;VALUE=DATE:20270131') // last day to vote
    expect(ics).toContain('DTSTART:20270208T120000Z') // results at noon
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4)
  })

  it('is a well-formed calendar file', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
    for (const line of ics.split('\r\n')) expect(line.length).toBeLessThanOrEqual(75)
  })
})

describe('calendar text', () => {
  it('escapes commas, semicolons and new lines', () => {
    expect(icsText('a, b; c\nd')).toBe('a\\, b\\; c\\nd')
  })
  it('folds long lines', () => {
    const folded = fold('X'.repeat(160))
    expect(folded.split('\r\n').every((l) => l.length <= 75)).toBe(true)
    expect(folded.replace(/\r\n /g, '')).toBe('X'.repeat(160))
  })
})
