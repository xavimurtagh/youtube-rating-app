/**
 * The poll's dates as a calendar file, so people can put them in their own
 * calendar and be reminded without us ever needing their email address.
 */

type Dated = { slug: string; year: number; votingAt: string; closesAt: string; publishedAt: string }

const DAY = 864e5

/** YYYYMMDD for an all-day event, in UK time (UTC in winter, when the poll runs). */
function day(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10).replace(/-/g, '')
}

function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** Escapes text for a calendar file. */
export function icsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Folds a line at 75 characters, as calendar files require. */
export function fold(line: string): string {
  if (line.length <= 75) return line
  const parts = [line.slice(0, 75)]
  for (let i = 75; i < line.length; i += 74) parts.push(` ${line.slice(i, i + 74)}`)
  return parts.join('\r\n')
}

export function pollCalendar(poll: Dated, { name, origin, now = Date.now() }: { name: string; origin: string; now?: number }): string {
  const link = `${origin}/polls/${poll.slug}`
  const voting = new Date(poll.votingAt).getTime()
  const closes = new Date(poll.closesAt).getTime()
  const results = new Date(poll.publishedAt).getTime()
  const host = origin.replace(/^https?:\/\//, '') || 'poll'

  const allDay = (uid: string, at: number, summary: string, description: string, alarm: string) => [
    'BEGIN:VEVENT',
    `UID:${poll.slug}-${uid}@${host}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART;VALUE=DATE:${day(at)}`,
    `DTEND;VALUE=DATE:${day(at + DAY)}`,
    `SUMMARY:${icsText(summary)}`,
    `DESCRIPTION:${icsText(`${description} ${link}`)}`,
    `URL:${link}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT9H',
    `DESCRIPTION:${icsText(alarm)}`,
    'END:VALARM',
    'END:VEVENT',
  ]

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${icsText(name)}//Poll ${poll.year}//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(`${name} ${poll.year}`)}`,
    ...allDay('last-nominations', voting - DAY, `Last day to nominate: ${name}`, 'Nominations close at midnight.', 'Last day to nominate'),
    ...allDay('voting', voting, `Voting opens: ${name}`, 'Rate the nominees from 1 to 10.', 'Voting opens today'),
    ...allDay('last-votes', closes - DAY, `Last day to vote: ${name}`, 'Voting closes at midnight.', 'Last day to vote'),
    'BEGIN:VEVENT',
    `UID:${poll.slug}-results@${host}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(results)}`,
    `DTEND:${stamp(results + 3600e3)}`,
    `SUMMARY:${icsText(`The results: ${name}`)}`,
    `DESCRIPTION:${icsText(`The winners, as members rated them. ${link}/results`)}`,
    `URL:${link}/results`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}
