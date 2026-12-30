/**
 * Having someone round: a link that holds a room, the five on its wall and a
 * few more ratings, so a friend can rate the same videos and see how alike
 * their taste is, with no account. Client-safe.
 *
 * Everything is in the part of the link after the #, which browsers never send
 * to a server. Titles aren't in it: they come from our own refreshed copies.
 */
import { cleanVideoId } from '../utils/videoUtils'
import { RECOMMEND_DEFAULTS, tasteMatch } from './recommend'
import { withArticle } from './format'
import { ROOM_SLEEVES, cleanRoom, isMemberId, packRoom, unpackRoom } from './room'
import type { Room } from './room'
import { STARTER_IDS } from './starters'

/** Ratings a link carries: the five on the wall, then others worth comparing. */
export const VISIT_RATINGS = 10
/** Shared videos before we say how alike two people are, as everywhere else. */
export const VISIT_LEAST = RECOMMEND_DEFAULTS.minOverlap
/** Where the answer comes up by itself. */
export const VISIT_ENOUGH = 5

export interface Score {
  id: string
  score: number
}

export interface Visit {
  /** Theirs, name included. */
  room: Room
  /** The first five are the wall, best first. */
  ratings: Score[]
  /** Their id, when they're a member with a public profile, so a friend can follow them. */
  from?: string
  /** In a result sent back: what the friend gave the same videos, and the friend's name. */
  back?: Score[]
  guest?: string
}

const PLACE = new Map(STARTER_IDS.map((id, i) => [id, i]))
const place = (id: string) => PLACE.get(id) ?? STARTER_IDS.length

/** One of each video, whole scores from 1 to 10, no more than a link carries. */
function cleanScores(raw: Score[]): Score[] {
  const out = new Map<string, Score>()
  for (const { id, score } of raw) {
    if (cleanVideoId(id) === id && Number.isInteger(score) && score >= 1 && score <= 10 && !out.has(id)) out.set(id, { id, score })
  }
  return [...out.values()].slice(0, VISIT_RATINGS)
}

/**
 * What goes in the link: the wall, then the one they liked least (a shared
 * dislike says as much as a shared favourite), then the most widely seen.
 */
export function visitRatings(wall: Score[], rated: Score[]): Score[] {
  const up = new Set(wall.map((r) => r.id))
  const rest = rated.filter((r) => !up.has(r.id)).sort((a, b) => place(a.id) - place(b.id))
  const least = [...rest].sort((a, b) => a.score - b.score)[0]
  return cleanScores([...wall, ...(least ? [least] : []), ...rest]).map(({ id, score }) => ({ id, score }))
}

/** A name on one line, with nothing invisible in it, or half of an emoji. */
const cleanName = (name: string) => name.replace(/[\s\p{C}]+/gu, ' ').trim()

/** Escaped harder than usual: some apps end a link at a bracket or an apostrophe. */
const escaped = (text: string) => encodeURIComponent(text).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

const packScores = (list: Score[]) => cleanScores(list).map((r) => r.id + (r.score % 10)).join('')
const unpackScores = (packed: string) => cleanScores((packed.match(/.{12}/g) || []).map((r) => ({ id: r.slice(0, 11), score: Number(r[11]) || 10 })))

function unpackName(raw: string | undefined): string {
  try {
    return cleanRoom({ name: cleanName(decodeURIComponent(raw || '')) }).name
  } catch {
    return '' // A mangled name: they go without one.
  }
}

/** The part of the link after the #. Each rating is the video's 11 characters and one for the score (0 for 10). */
export function packVisit({ room, ratings, from }: Visit): string {
  const name = cleanName(cleanRoom(room).name)
  const by = name ? `by=${escaped(name)}&` : ''
  return `${isMemberId(from) ? `from=${from}&` : ''}${by}room=${packRoom(room)}&rated=${packScores(ratings)}`
}

/** A result, to send back: the link they were sent, with what the friend gave the same videos. */
export function packResult(visit: Visit, mine: Map<string, number>, guest: string): string {
  const back = visit.ratings.filter((r) => mine.has(r.id)).map((r) => ({ id: r.id, score: mine.get(r.id)! }))
  const name = cleanName(cleanRoom({ name: guest }).name)
  return `${packVisit(visit)}&back=${packScores(back)}${name ? `&with=${escaped(name)}` : ''}`
}

export function unpackVisit(hash: string): Visit | null {
  const room = unpackRoom(hash)
  const rated = /(?:^#?|&)rated=((?:[\w-]{11}\d)+)(?:&|$)/.exec(hash || '')
  if (!room || !rated) return null
  const ratings = unpackScores(rated[1])
  if (ratings.length < ROOM_SLEEVES) return null
  const read = (key: string) => new RegExp(`(?:^#?|&)${key}=([^&]*)`).exec(hash)?.[1]
  const visit: Visit = { room: cleanRoom({ ...room, name: unpackName(read('by')) }), ratings }
  const from = read('from')
  if (isMemberId(from)) visit.from = from
  const asked = new Set(ratings.map((r) => r.id))
  const back = unpackScores(/^(?:[\w-]{11}\d)+$/.test(read('back') || '') ? read('back')! : '').filter((r) => asked.has(r.id))
  if (back.length >= VISIT_LEAST) {
    visit.back = back
    visit.guest = unpackName(read('with'))
  }
  return visit
}

/** The order a visitor is asked in: the ones they've most likely seen first. */
export const askOrder = (ratings: Score[]): string[] =>
  ratings.map((r) => r.id).sort((a, b) => place(a) - place(b))

export interface Comparison {
  /** Videos both have rated. */
  shared: number
  /** 0 to 100, or null while there's too little to go on. */
  match: number | null
  /** Where they're most of one mind, and how: both loved it, or neither did. */
  same: { id: string; loved: boolean } | null
  /** Where they're furthest apart. */
  apart: { id: string; theirs: number; mine: number } | null
}

export function compare(theirs: Score[], mine: Map<string, number>): Comparison {
  const both = theirs.filter((r) => mine.has(r.id)).map((r) => ({ id: r.id, theirs: r.score, mine: mine.get(r.id)! }))
  // Agreeing means both feeling strongly the same way: two 6s aren't worth a mention.
  const agreed = both
    .map((r) => ({ id: r.id, loved: r.theirs + r.mine > 11, strength: Math.max(Math.min(r.theirs, r.mine) - 7, 5 - Math.max(r.theirs, r.mine)) }))
    .filter((r) => r.strength > 0)
    .sort((a, b) => b.strength - a.strength)[0]
  const apart = [...both].sort((a, b) => Math.abs(b.theirs - b.mine) - Math.abs(a.theirs - a.mine))[0]
  return {
    shared: both.length,
    match: both.length >= VISIT_LEAST ? Math.round(tasteMatch(both.map((r) => r.theirs), both.map((r) => r.mine)) * 100) : null,
    same: agreed ? { id: agreed.id, loved: agreed.loved } : null,
    apart: apart && Math.abs(apart.theirs - apart.mine) >= 3 ? apart : null,
  }
}

/**
 * The match in words, for whoever's reading: the friend who came round
 * ('guest'), the person whose room it is ('owner'), or anyone else the result
 * was sent to. Names may be missing; `title` gives a video's.
 */
export function verdict(
  { match, same, apart }: Comparison,
  { owner, guest, seat, title }: { owner: string; guest: string; seat: 'guest' | 'owner' | null; title: (id: string) => string }
): { heading: string; lines: string[] } {
  const other = seat === 'guest' ? owner : guest
  const pair = seat ? `You and ${other || 'your friend'}` : owner && guest ? `${owner} and ${guest}` : owner || guest ? `${owner || guest} and a friend` : 'Two friends'
  const lines: string[] = []
  if (same) lines.push(same.loved ? `${seat ? 'You' : 'They'} both loved ${title(same.id)}.` : `Neither of ${seat ? 'you' : 'them'} could stand ${title(same.id)}.`)
  if (apart) {
    const [first, second] = seat === 'guest' ? [apart.mine, apart.theirs] : [apart.theirs, apart.mine]
    const [who, whom] = seat ? ['you', other || 'they'] : [owner || 'one', guest || 'the other']
    lines.push(`Don’t bring up ${title(apart.id)}: ${who} gave it ${withArticle(first)}, ${whom} gave it ${withArticle(second)}.`)
  }
  if (lines.length === 0) lines.push('Nothing to fall out over.')
  return { heading: `${pair}: ${withArticle(match)}% taste match.`, lines }
}
