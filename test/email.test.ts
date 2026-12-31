import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { picksWeekend, pollNews, secondedSince, sentKey } from '../lib/email'
import { esc, hello, picksMail, resultsMail, secondedMail, short, votingMail } from '../lib/emailTemplates'
import { SAMPLES, sampleMail } from '../lib/emailSamples'
import { mailDaily, mailMissing, readStopToken, sendLetters, stopToken } from '../lib/mailer'
import { POLLS } from '../lib/polls'

const at = (s: string) => new Date(s)
const ctx = { origin: 'https://example.com', stopUrl: 'https://example.com/stop-emails?t=a.picks.b' }

describe('when emails go', () => {
  it('sends picks on Friday, and to whoever is left on Saturday and Sunday', () => {
    expect(picksWeekend(at('2027-01-08T16:40:00Z'))).toBe('2027-01-08')
    expect(picksWeekend(at('2027-01-09T16:40:00Z'))).toBe('2027-01-08')
    expect(picksWeekend(at('2027-01-10T23:59:00Z'))).toBe('2027-01-08')
    expect(picksWeekend(at('2027-01-11T00:01:00Z'))).toBeNull()
    expect(picksWeekend(at('2027-01-07T16:40:00Z'))).toBeNull()
  })

  it('knows what there is to say about the poll', () => {
    const poll = POLLS[0]
    expect(pollNews(poll, at('2026-11-20T12:00:00Z'))).toBeNull()
    expect(pollNews(poll, at('2027-01-31T23:59:00Z'))).toBe('seconded')
    expect(pollNews(poll, at('2027-02-01T16:40:00Z'))).toBe('voting')
    expect(pollNews(poll, at('2027-02-20T16:40:00Z'))).toBeNull() // Old news by then.
    expect(pollNews(poll, at('2027-03-05T16:40:00Z'))).toBeNull() // Counting.
    expect(pollNews(poll, at('2027-03-08T16:40:00Z'))).toBe('results')
    expect(pollNews(poll, at('2027-04-08T16:40:00Z'))).toBeNull()
  })

  it('keeps its notes short enough for the table', () => {
    expect(sentKey.seconded('0b2f6a1e-1111-2222-3333-444455556666').length).toBeLessThanOrEqual(80)
  })
})

describe('someone else nominated yours', () => {
  const nom = (userId: string, day: number) => ({ userId, createdAt: `2026-12-${String(day).padStart(2, '0')}T10:00:00Z` })
  const long = at('2026-12-01T00:00:00Z')
  const ids = (list: { id: string }[]) => list.map((e) => e.id)

  it('tells the one who went first, not the one who made it two or came after', () => {
    const entries = [{ id: 'e', nominations: [nom('late', 9), nom('first', 3), nom('second', 5)] }]
    expect(ids(secondedSince(entries, 'first', long, 2))).toEqual(['e'])
    expect(ids(secondedSince(entries, 'second', long, 2))).toEqual([])
    expect(ids(secondedSince(entries, 'late', long, 2))).toEqual([])
    expect(ids(secondedSince(entries, 'nobody', long, 2))).toEqual([])
  })

  it('says nothing while it still needs one, or about what happened before they asked', () => {
    expect(secondedSince([{ id: 'e', nominations: [nom('first', 3)] }], 'first', long, 2)).toEqual([])
    expect(secondedSince([{ id: 'e', nominations: [nom('first', 3), nom('second', 5)] }], 'first', at('2026-12-06T00:00:00Z'), 2)).toEqual([])
  })
})

describe('what they say', () => {
  const nasty = '<img src=x onerror="alert(1)"> & "co"\r\nBcc: someone@example.com'
  const video = { videoId: 'abcdefghijk', title: nasty, channel: '<b>Me</b>', category: 'Comedy' }

  it('escapes whatever people or YouTube wrote, and keeps subjects to one line', () => {
    const mails = [
      secondedMail({ name: '<i>Al</i>', slug: '2026', votingDay: '1 February', videos: [video] }, ctx),
      votingMail({ name: nasty, slug: '2026', year: 2026, nominees: 3, lastDay: '28 February', resultsDay: '8 March', made: [video], nominated: true }, ctx),
      resultsMail({ slug: '2026', year: 2026, winners: [video], yours: [] }, ctx),
      picksMail({ weekend: '2027-01-08', picks: [1, 2, 3].map(() => ({ ...video, rec: { because: { kind: 'channel', channel: '<b>Me</b>' } } })) }, ctx),
    ]
    for (const m of mails) {
      expect(m.html).not.toContain('<img src=x')
      expect(m.html).not.toMatch(/<b>Me|<i>Al/)
      expect(m.subject).not.toMatch(/[\r\n]/)
      expect(m.subject.length).toBeLessThan(90)
    }
    expect(esc(`<'">&`)).toBe('&lt;&#39;&quot;&gt;&amp;')
  })

  it('can always be stopped, and holds no stills, trackers or gaps', () => {
    for (const s of SAMPLES) {
      const m = sampleMail(s, 'Alex Moreau', { ...ctx, postal: '1 High Street' })
      for (const part of [m.html, m.text]) {
        expect(part).toContain('/stop-emails?t=a.picks.b')
        expect(part).toContain('1 High Street')
        expect(part).not.toMatch(/undefined|null|NaN|ytimg/)
      }
      expect(m.html.match(/<img/g)).toHaveLength(1)
      expect(m.html).toMatch(/src="https:\/\/example\.com\/email\/[a-z0-9-]+\.jpg"/)
      expect(m.text).toContain('Hello Alex,')
    }
  })

  it('says it the way a person would', () => {
    const made = (n: number) => Array.from({ length: n }, () => ({ ...video, title: 'A good one' }))
    const vote = (n: number, nominated = true) =>
      votingMail({ slug: '2026', year: 2026, nominees: 12, lastDay: '28 February', resultsDay: '8 March', made: made(n), nominated }, ctx)
    expect(vote(1).subject).toBe('“A good one” is on the ballot')
    expect(vote(2).subject).toBe('Two of your nominations are on the ballot')
    expect(vote(0).subject).toBe('Voting is open')
    expect(vote(0).text).toContain('didn’t find a second nomination')
    expect(vote(0, false).text).not.toContain('second nomination')
    expect(hello('Member')).toBe('Hello,')
    expect(hello('  Ana  Lima')).toBe('Hello Ana,')
    expect(short('A very long title that goes on and on, and then on a bit more')).toBe('A very long title that goes on and on, and then…')
  })
})

describe('links that stop emails', () => {
  it('work for the member and the kind they were made for, and nothing else', () => {
    const token = stopToken('u-1', 'picks', 'secret')
    expect(readStopToken(token, 'secret')).toEqual({ userId: 'u-1', kind: 'picks' })
    expect(readStopToken(token.replace('u-1', 'u-2'), 'secret')).toBeNull()
    expect(readStopToken(token.replace('.picks.', '.poll.'), 'secret')).toBeNull()
    expect(readStopToken(token, 'another')).toBeNull()
    expect(readStopToken(token, '')).toBeNull()
    for (const bad of [undefined, null, '', 'a.b', 'a.picks.', [token], `${token}.x`, 'x'.repeat(500)]) expect(readStopToken(bad, 'secret')).toBeNull()
  })
})

describe('sending', () => {
  const mail = { subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' }
  const letters = [{ to: 'sam@example.com', mail, token: 'u-1.picks.sig' }]
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

  beforeEach(() => {
    vi.stubEnv('RESEND_API_KEY', 're_key')
    vi.stubEnv('MAIL_FROM', 'Manzara <hello@example.com>')
    vi.stubEnv('NEXTAUTH_SECRET', 'secret')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('does nothing until it’s set up', async () => {
    vi.stubEnv('MAIL_FROM', '')
    const fetcher = vi.fn()
    expect(mailMissing()).toEqual(['MAIL_FROM'])
    expect((await sendLetters(letters, ctx.origin, 'once', fetcher)).outcome).toBe('refused')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('sends each its own one-click unsubscribe', async () => {
    const fetcher = vi.fn(async () => reply(200, { data: [{ id: '1' }] }))
    expect(await sendLetters(letters, ctx.origin, 'once', fetcher as any)).toEqual({ outcome: 'sent' })
    const [url, init] = fetcher.mock.calls[0] as any
    expect(url).toBe('https://api.resend.com/emails/batch')
    expect(init.headers['Idempotency-Key']).toBe('once')
    const [sent] = JSON.parse(init.body)
    expect(sent.to).toEqual(['sam@example.com'])
    expect(sent.headers['List-Unsubscribe']).toBe('<https://example.com/api/email/stop?t=u-1.picks.sig>')
    expect(sent.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
  })

  it('knows a refusal from a silence, and tries a stumble again under the same name', async () => {
    const quota = await sendLetters(letters, ctx.origin, 'a', (async () => reply(429, { name: 'daily_quota_exceeded', message: 'for sam@example.com' })) as any)
    expect(quota.outcome).toBe('refused')
    expect(quota.problem).toContain('daily_quota_exceeded')
    expect(quota.problem).not.toContain('sam@')

    const stumble = vi.fn().mockResolvedValueOnce(reply(502, {})).mockResolvedValueOnce(reply(200, { data: [] }))
    expect((await sendLetters(letters, ctx.origin, 'b', stumble as any)).outcome).toBe('sent')
    expect(stumble.mock.calls.map((c: any) => c[1].headers['Idempotency-Key'])).toEqual(['b', 'b'])

    const silence = vi.fn().mockRejectedValue(new Error('timeout'))
    expect((await sendLetters(letters, ctx.origin, 'c', silence as any)).outcome).toBe('unsure')
    expect(silence).toHaveBeenCalledTimes(2)
  })

  it('keeps to the free allowance unless told otherwise', () => {
    expect(mailDaily()).toBe(100)
    vi.stubEnv('MAIL_DAILY', '500')
    expect(mailDaily()).toBe(500)
    vi.stubEnv('MAIL_DAILY', 'lots')
    expect(mailDaily()).toBe(100)
  })
})
