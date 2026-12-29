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
import { ROOM_SLEEVES, cleanRoom, packRoom, unpackRoom } from './room'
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

/** The part of the link after the #. Each rating is the video's 11 characters and one for the score (0 for 10). */
export function packVisit({ room, ratings }: Visit): string {
  const name = cleanName(cleanRoom(room).name)
  const by = name ? `by=${escaped(name)}&` : ''
  return `${by}room=${packRoom(room)}&rated=${cleanScores(ratings).map((r) => r.id + (r.score % 10)).join('')}`
}

export function unpackVisit(hash: string): Visit | null {
  const room = unpackRoom(hash)
  const rated = /(?:^#?|&)rated=((?:[\w-]{11}\d)+)(?:&|$)/.exec(hash || '')
  if (!room || !rated) return null
  const ratings = cleanScores((rated[1].match(/.{12}/g) || []).map((r) => ({ id: r.slice(0, 11), score: Number(r[11]) || 10 })))
  if (ratings.length < ROOM_SLEEVES) return null
  let name = ''
  try {
    name = cleanName(decodeURIComponent(/(?:^#?|&)by=([^&]*)/.exec(hash)?.[1] || ''))
  } catch {
    // A mangled name: they go without one.
  }
  return { room: cleanRoom({ ...room, name }), ratings }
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
