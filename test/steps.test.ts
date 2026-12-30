import { describe, expect, it } from 'vitest'
import { STEPS, isRobot, isStep, stepKey, stepTable, visitSource } from '../lib/steps'

const at = (over: object) => ({ search: '', pathname: '/', referrer: '', host: 'example.com', userAgent: 'Mozilla/5.0 Safari', ...over })
const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/22B83 Instagram 361.0.0.35.82 (iPhone16,2; iOS 18_1)'
const FACEBOOK = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.38.108]'

describe('where a visit came from', () => {
  it('believes the link’s own tag first', () => {
    expect(visitSource(at({ search: '?utm_source=tiktok', userAgent: INSTAGRAM, referrer: 'https://l.facebook.com/' }))).toBe('tiktok')
  })

  it('tells Instagram from Facebook by the app, whatever address the link went through', () => {
    expect(visitSource(at({ userAgent: INSTAGRAM, referrer: 'https://l.facebook.com/' }))).toBe('instagram')
    expect(visitSource(at({ userAgent: FACEBOOK, referrer: 'https://m.facebook.com/' }))).toBe('facebook')
  })

  it('falls back to the page before, then to nothing', () => {
    expect(visitSource(at({ referrer: 'https://l.instagram.com/?u=x' }))).toBe('instagram')
    expect(visitSource(at({ referrer: 'https://lm.facebook.com/l.php' }))).toBe('facebook')
    expect(visitSource(at({ referrer: 'https://www.google.co.uk/' }))).toBe('search')
    expect(visitSource(at({ referrer: 'android-app://com.reddit.frontpage/' }))).toBe('reddit')
    expect(visitSource(at({ referrer: 'https://notfacebook.com/' }))).toBe('other')
    expect(visitSource(at({ referrer: 'https://example.com/polls' }))).toBe('direct')
    expect(visitSource(at({ referrer: 'nonsense' }))).toBe('direct')
  })

  it('calls a friend’s room a friend', () => {
    expect(visitSource(at({ pathname: '/visit', userAgent: INSTAGRAM }))).toBe('friend')
  })
})

describe('the tallies', () => {
  it('takes only our own steps', () => {
    for (const s of STEPS) expect(isStep(s)).toBe(true)
    for (const s of ['', 'came:x', null, 3, 'toString']) expect(isStep(s)).toBe(false)
  })

  it('leaves out crawlers and link previews', () => {
    expect(isRobot('facebookexternalhit/1.1')).toBe(true)
    expect(isRobot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true)
    expect(isRobot(INSTAGRAM)).toBe(false)
  })

  it('adds up the last thirty days, by source', () => {
    const now = new Date('2027-01-31T12:00:00Z')
    const day = (d: string) => new Date(`${d}T09:00:00Z`)
    const row = (step: any, source: any, d: string, count: number) => ({ key: stepKey(step, source, day(d)), count })
    const table = stepTable(
      [
        row('came', 'instagram', '2027-01-30', 7),
        row('came', 'instagram', '2027-01-31', 3),
        row('rated', 'instagram', '2027-01-31', 2),
        row('came', 'facebook', '2027-01-05', 20),
        row('came', 'facebook', '2026-12-31', 500), // too long ago
        row('inapp', 'instagram', '2027-01-30', 4),
        row('sent', 'direct', '2027-01-30', 1),
        { key: 'step:2027-01-30:junk:instagram', count: 9 },
      ],
      new Map([['instagram', 1], ['untagged', 5]]),
      now
    )
    expect(table).toEqual({
      started: '2027-01-05',
      bySource: [
        { source: 'facebook', came: 20, rated: 0, five: 0, signin: 0, joined: 0 },
        { source: 'instagram', came: 10, rated: 2, five: 0, signin: 0, joined: 1 },
      ],
      inapp: 4,
      rooms: { sent: 1, visited: 0, matched: 0, returned: 0 },
    })
  })
})
