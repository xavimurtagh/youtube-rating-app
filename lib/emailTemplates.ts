import { BRAND } from './brand'
import { describeReason, formatDuration, spelled } from './format'
import { KIND_WORDS, type EmailKind } from './email'

/**
 * What the emails say. Each has one job, reads like a note from a person, and
 * comes as HTML and as plain text. No video stills, no tracking pixels and no
 * counted links: the one picture is our own room, painted by
 * `scripts/make-previews.js`, with the headline on the laptop.
 *
 * Everything a member or YouTube wrote (names, titles) goes through `esc`.
 */

export interface Mail {
  subject: string
  html: string
  text: string
}

/** Where links go, and what has to be at the foot of every email. */
export interface MailContext {
  origin: string
  /** The page that stops this kind of email, signed for this member. */
  stopUrl: string
  /** Shown in the footer when set: some countries ask for a postal address. */
  postal?: string | null
}

interface EmailVideo {
  videoId: string
  title: string
  channel?: string | null
  duration?: string | null
}

export const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** One line, no control characters: safe in a subject. */
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim()

/** A title short enough for a subject line, cut between words. */
export function short(title: string, max = 48): string {
  const clean = oneLine(title)
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  return `${(cut.lastIndexOf(' ') > max * 0.5 ? cut.slice(0, cut.lastIndexOf(' ')) : cut).replace(/[\s,.:;|–—-]+$/, '')}…`
}

/** "Hello Sam," or just "Hello," when we don't have a real name. */
export function hello(name?: string | null): string {
  const first = oneLine(name || '').split(' ')[0].slice(0, 30)
  return first && first !== 'Member' ? `Hello ${first},` : 'Hello,'
}

const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`)

// ---------- the frame ---------------------------------------------------------

const SERIF = "Newsreader, Georgia, 'Times New Roman', serif"
const SANS = "'Schibsted Grotesk', -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

/** A paragraph, or a few videos. Text is plain here and escaped when it's drawn. */
type Part = { p: string } | { videos: { over?: string; title: string; href?: string; sub?: string; under?: string }[] }

interface Letter {
  subject: string
  /** Shown after the subject in an inbox. */
  peek: string
  picture: string
  /** What the laptop in the picture says, for anyone who doesn't see it. */
  headline: string
  hello: string
  parts: Part[]
  button: { label: string; href: string }
  kind: EmailKind
  why: string
}

function drawPart(part: Part): string {
  if ('p' in part) return `<p style="margin:0 0 18px">${esc(part.p)}</p>`
  const rows = part.videos.map((v) => {
    const title = `<span class="ink" style="font-family:${SERIF};font-size:21px;line-height:1.25;color:#1a1815">${esc(v.title)}</span>`
    return `<tr><td class="rule" style="border-top:1px solid #d9d4cb;padding:14px 0 15px">
${v.over ? `<div class="soft" style="font-size:14px;line-height:1.5;color:#6c655c">${esc(v.over)}</div>` : ''}
${v.href ? `<a href="${esc(v.href)}" style="text-decoration:none">${title}</a>` : title}
${v.sub ? `<div class="soft" style="font-size:14px;line-height:1.5;color:#6c655c;padding-top:2px">${esc(v.sub)}</div>` : ''}
${v.under ? `<div style="font-size:15px;line-height:1.5;padding-top:6px">${esc(v.under)}</div>` : ''}
</td></tr>`
  })
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 8px">${rows.join('')}</table>`
}

function write(letter: Letter, ctx: MailContext): Mail {
  const { origin, stopUrl, postal } = ctx
  const settings = `${origin}/settings`
  const stop = `Stop ${KIND_WORDS[letter.kind]}`
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(letter.subject)}</title>
<style>
@media (prefers-color-scheme: dark) {
  .paper { background: #13120f !important; color: #cfc7b9 !important; }
  .ink { color: #ece6da !important; }
  .soft, .soft a { color: #a0978a !important; }
  .rule { border-color: #34312b !important; }
  .btn { background: #ece6da !important; color: #13120f !important; }
}
</style>
</head>
<body class="paper" style="margin:0;padding:0;background:#f3efe7;color:#3c3731">
<div style="display:none;max-height:0;overflow:hidden">${esc(letter.peek)}</div>
<table role="presentation" class="paper" width="100%" cellpadding="0" cellspacing="0" style="background:#f3efe7;color:#3c3731">
<tr><td align="center" style="padding:24px 16px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left;font-family:${SANS};font-size:17px;line-height:1.55">
<tr><td style="padding:0 0 26px">
<a href="${esc(letter.button.href)}" style="text-decoration:none"><img class="ink" src="${esc(`${origin}/email/${letter.picture}.jpg`)}" width="560" alt="${esc(letter.headline)}" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:2px;font-family:${SERIF};font-size:30px;line-height:1.2;color:#1a1815"></a>
</td></tr>
<tr><td>
<p style="margin:0 0 18px">${esc(letter.hello)}</p>
${letter.parts.map(drawPart).join('\n')}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 34px"><tr><td>
<a class="btn" href="${esc(letter.button.href)}" style="display:inline-block;background:#1a1815;color:#f3efe7;text-decoration:none;font-size:16px;font-weight:500;line-height:1;padding:15px 22px;border-radius:2px">${esc(letter.button.label)}</a>
</td></tr></table>
</td></tr>
<tr><td class="soft rule" style="border-top:1px solid #d9d4cb;padding-top:16px;font-size:13px;line-height:1.6;color:#6c655c">
${esc(letter.why)}<br>
<a href="${esc(stopUrl)}" style="color:#6c655c">${esc(stop)}</a> &nbsp;·&nbsp; <a href="${esc(settings)}" style="color:#6c655c">Settings</a> &nbsp;·&nbsp; <a href="${esc(`${origin}/privacy`)}" style="color:#6c655c">Privacy</a><br><br>
${esc(BRAND.disclaimer)}${postal ? `<br>${esc(postal)}` : ''}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`
  const lines = [
    letter.headline,
    letter.hello,
    ...letter.parts.map((part) =>
      'p' in part
        ? part.p
        : part.videos.map((v) => [v.over, v.title, v.sub, v.under, v.href].filter(Boolean).map((l) => oneLine(l as string)).join('\n')).join('\n\n')
    ),
    `${letter.button.label}: ${letter.button.href}`,
    '--',
    `${letter.why}\n${stop}: ${stopUrl}\nSettings: ${settings}`,
    [BRAND.disclaimer, postal].filter(Boolean).join('\n'),
  ]
  return { subject: oneLine(letter.subject), html, text: `${lines.join('\n\n')}\n` }
}

const tagged = (origin: string, path: string, campaign: string) => `${origin}${path}?utm_source=email&utm_campaign=${campaign}`
const subOf = (v: EmailVideo) => [v.channel, v.duration ? formatDuration(v.duration) : null].filter(Boolean).join(' · ')

const POLL_WHY = `You asked ${BRAND.name} for news of the poll.`

// ---------- the emails --------------------------------------------------------

/** Someone else nominated what you nominated, so it's heading for the ballot. */
export function secondedMail(
  d: { name?: string | null; slug: string; votingDay: string; videos: (EmailVideo & { category: string })[] },
  ctx: MailContext
): Mail {
  const one = d.videos.length === 1
  return write(
    {
      subject: one ? `Someone else loved “${short(d.videos[0].title)}” too` : `Someone else loved ${spelled(d.videos.length)} of yours too`,
      peek: one ? 'It has the two nominations it needs for the ballot.' : 'They have the two nominations they need for the ballot.',
      picture: 'ballot',
      headline: 'It’s not just you.',
      hello: hello(d.name),
      parts: [
        {
          p: one
            ? 'Someone else has nominated a video you put forward. That makes two, which is what it needs for the ballot.'
            : 'Other people have nominated videos you put forward. Each now has two, which is what it needs for the ballot.',
        },
        { videos: d.videos.map((v) => ({ over: v.category, title: v.title, sub: v.channel || undefined, href: tagged(ctx.origin, `/watch/${v.videoId}`, 'seconded') })) },
        { p: `Voting opens on ${d.votingDay}. We’ll write when it does.` },
      ],
      button: { label: 'See the nominations', href: tagged(ctx.origin, `/polls/${d.slug}`, 'seconded') },
      kind: 'poll',
      why: POLL_WHY,
    },
    ctx
  )
}

/** Voting is open: which of yours are on the ballot, and how to vote. */
export function votingMail(
  d: {
    name?: string | null
    slug: string
    year: number
    nominees: number
    lastDay: string
    resultsDay: string
    /** Your nominations that made it. */
    made: (EmailVideo & { category: string })[]
    /** Whether you nominated anything at all. */
    nominated: boolean
  },
  ctx: MailContext
): Mail {
  const n = d.made.length
  const parts: Part[] = []
  if (n > 0) {
    parts.push({ p: n === 1 ? 'A video you nominated is on the ballot.' : `${spelled(n, { capital: true })} of the videos you nominated are on the ballot.` })
    parts.push({ videos: d.made.map((v) => ({ over: v.category, title: v.title, sub: v.channel || undefined })) })
    parts.push({ p: `Voting is open for the best of YouTube in ${d.year}.` })
  } else {
    parts.push({ p: `Voting is open for the best of YouTube in ${d.year}.${d.nominated ? ' Yours didn’t find a second nomination this time, but have a look at what did.' : ''}` })
  }
  parts.push({
    p: `${d.nominees === 1 ? 'There’s one nominee' : `There are ${spelled(d.nominees)} nominees`}. Rate the ones you’ve watched, from one to ten: your rating is your vote, and any you’ve already given count. You have until ${d.lastDay}, and the results are out on ${d.resultsDay}.`,
  })
  return write(
    {
      subject: n === 0 ? 'Voting is open' : n === 1 ? `“${short(d.made[0].title)}” is on the ballot` : `${spelled(n, { capital: true })} of your nominations are on the ballot`,
      peek: n === 0 ? `The best of YouTube in ${d.year}, chosen by members.` : 'Voting is open.',
      picture: 'voting',
      headline: 'Over to you.',
      hello: hello(d.name),
      parts,
      button: { label: 'See the ballot', href: tagged(ctx.origin, `/polls/${d.slug}`, 'voting') },
      kind: 'poll',
      why: POLL_WHY,
    },
    ctx
  )
}

/** The winners, and whether you nominated any of them. */
export function resultsMail(
  d: {
    name?: string | null
    slug: string
    year: number
    winners: (EmailVideo & { category: string })[]
    /** Ids of the winners this member nominated. */
    yours: string[]
  },
  ctx: MailContext
): Mail {
  const mine = d.winners.filter((w) => d.yours.includes(w.videoId))
  return write(
    {
      subject: mine.length ? 'You picked a winner' : `The best of YouTube in ${d.year}: the results`,
      peek: 'Chosen by members, category by category.',
      picture: 'results',
      headline: 'And the winners are…',
      hello: hello(d.name),
      parts: [
        {
          p: mine.length
            ? `The results are in, and you nominated the winner of ${list(mine.map((w) => w.category))}. Good eye.`
            : 'The votes are counted. These are the videos members loved most.',
        },
        { videos: d.winners.map((w) => ({ over: w.category, title: w.title, sub: w.channel || undefined, href: tagged(ctx.origin, `/watch/${w.videoId}`, 'results') })) },
      ],
      button: { label: 'See the full results', href: tagged(ctx.origin, `/polls/${d.slug}/results`, 'results') },
      kind: 'poll',
      why: POLL_WHY,
    },
    ctx
  )
}

/** The weekly picture changes, so Fridays don't all look the same. */
const WEEKEND_PICTURES = ['weekend-1', 'weekend-2', 'weekend-3']

/** Three picks for the weekend, each with its reason. */
export function picksMail(
  d: { name?: string | null; weekend: string; picks: (EmailVideo & { rec: Parameters<typeof describeReason>[0] })[] },
  ctx: MailContext
): Mail {
  const week = Math.floor(Date.parse(`${d.weekend}T00:00:00Z`) / (7 * 864e5))
  return write(
    {
      subject: `“${short(d.picks[0].title)}” and ${spelled(d.picks.length - 1)} more for the weekend`,
      peek: describeReason(d.picks[0].rec),
      picture: WEEKEND_PICTURES[week % WEEKEND_PICTURES.length],
      headline: 'Got plans this weekend?',
      hello: hello(d.name),
      parts: [
        { p: `${spelled(d.picks.length, { capital: true })} videos we think you’ll love, and why.` },
        {
          videos: d.picks.map((v) => ({
            title: v.title,
            sub: subOf(v),
            under: describeReason(v.rec),
            href: tagged(ctx.origin, `/watch/${v.videoId}`, 'picks'),
          })),
        },
        { p: 'Rate them once you’ve watched, and next Friday’s will be closer still.' },
      ],
      button: { label: 'See today’s picks', href: tagged(ctx.origin, '/', 'picks') },
      kind: 'picks',
      why: `You asked ${BRAND.name} for picks each Friday.`,
    },
    ctx
  )
}
