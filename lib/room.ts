/**
 * Your room: the other way to see the front page and Today. A laptop on a desk
 * by a round window, with your favourites on the wall as record sleeves. These
 * are the rules for it, client-safe; the drawing is in `components/room/`.
 *
 * Someone's choices stay in their browser (`lib/roomKeep.js`). Nothing here is
 * sent to us.
 */

export const WALLS = [
  { name: 'Terracotta', hex: '#cf8f76' },
  { name: 'Cream', hex: '#f0e2cc' },
  { name: 'Rose', hex: '#dc9aa8' },
  { name: 'Sage', hex: '#a3b48d' },
  { name: 'Sea', hex: '#6f9db0' },
  { name: 'Plum', hex: '#74506b' },
  { name: 'Mustard', hex: '#dba94c' },
  { name: 'Midnight', hex: '#48587e' },
]

export const VIEWS = { sunset: 'Sunset', city: 'The city', rain: 'Rain', snow: 'Snow' } as const
export const PETS = { cat: 'Cat', dog: 'Dog', owl: 'Owl', snail: 'Snail' } as const
export const THINGS = {
  guitar: 'Guitar',
  ramen: 'Ramen',
  planet: 'Planet lamp',
  camera: 'Camera',
  football: 'Football',
  plant: 'Plant',
  controller: 'Games',
  brushes: 'Paint',
  books: 'Books',
  cake: 'Cake',
} as const

export type View = keyof typeof VIEWS
export type Pet = keyof typeof PETS
export type Thing = keyof typeof THINGS

/** Places on the desk. */
export const ROOM_THINGS = 3
/** Sleeves on the wall: the first is the big one. */
export const ROOM_SLEEVES = 5
const NAME_MAX = 24

/** A member's id, as our database makes them. */
export const isMemberId = (raw: unknown): raw is string => typeof raw === 'string' && /^[a-z0-9-]{8,40}$/i.test(raw)

export interface Room {
  name: string
  wall: string
  view: View
  pet: Pet
  things: Thing[]
}

export const DEFAULT_ROOM: Room = { name: '', wall: '#cf8f76', view: 'sunset', pet: 'cat', things: ['guitar', 'ramen', 'planet'] }

const has = <T extends object>(set: T, key: unknown): key is keyof T => typeof key === 'string' && Object.prototype.hasOwnProperty.call(set, key)

/** Anything read back from storage or a link: whatever isn't one of ours becomes the default. */
export function cleanRoom(raw: unknown): Room {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const things = Array.isArray(r.things) ? [...new Set(r.things.filter((k): k is Thing => has(THINGS, k)))].slice(0, ROOM_THINGS) : null
  return {
    name: typeof r.name === 'string' ? r.name.trim().slice(0, NAME_MAX) : '',
    wall: WALLS.some((w) => w.hex === r.wall) ? (r.wall as string) : DEFAULT_ROOM.wall,
    view: has(VIEWS, r.view) ? r.view : DEFAULT_ROOM.view,
    pet: has(PETS, r.pet) ? r.pet : DEFAULT_ROOM.pet,
    things: things || [...DEFAULT_ROOM.things],
  }
}

/** Adds a thing to the desk, or takes it away. When the desk is full the oldest makes way. */
export function toggleThing(things: Thing[], thing: Thing): Thing[] {
  if (things.includes(thing)) return things.filter((k) => k !== thing)
  return [...things.slice(things.length >= ROOM_THINGS ? 1 - ROOM_THINGS : 0), thing]
}

/** For the part of a link that never reaches a server (see `linkWithTrial`). The name is left out. */
export function packRoom(room: Room): string {
  const r = cleanRoom(room)
  return [WALLS.findIndex((w) => w.hex === r.wall), r.view, r.pet, r.things.join('-') || '0'].join('.')
}

export function unpackRoom(hash: string): Room | null {
  const m = /(?:^#?|&)room=(\d)\.([a-z]+)\.([a-z]+)\.([a-z-]+|0)(?:&|$)/.exec(hash || '')
  if (!m) return null
  return cleanRoom({ wall: WALLS[Number(m[1])]?.hex, view: m[2], pet: m[3], things: m[4] === '0' ? [] : m[4].split('-') })
}

export const roomTitle = (name: string): string => (name.trim() ? `${name.trim()}’s room` : 'My room')

export interface Rated {
  id: string
  title: string
  score: number
}

/** What goes on the wall: the highest scores first, and the newest of equals. `rated` is oldest first. */
export function sleeves(rated: Rated[]): Rated[] {
  return rated
    .map((r, i) => ({ r, i }))
    .sort((a, b) => b.r.score - a.r.score || b.i - a.i)
    .slice(0, ROOM_SLEEVES)
    .map(({ r }) => r)
}

/**
 * A video's title, short enough to set on a record sleeve: what's in brackets
 * and after a bar goes, and long ones end at a word.
 */
export function sleeveTitle(title: string, max = 44): string {
  let t = title
    .replace(/[([【][^)\]】]*[)\]】]/g, ' ')
    .replace(/\s+[|｜]\s.*$/, '')
    .replace(/\s+(M\/V|MV)$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s\-–—:,]+$/, '')
  if (!t) t = title.trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s\-–—:,.]+$/, '')}…`
}

export const channels = (hex: string): [number, number, number] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]

/** Light walls take dark ink. */
export function isPale(hex: string): boolean {
  const [r, g, b] = channels(hex)
  return r * 0.3 + g * 0.59 + b * 0.11 > 0.74
}

export type Look = 'room' | 'plain'
export const LOOK_COOKIE = 'matinee_look'

/** Which look someone chose, from the request's cookies; null if they haven't. */
export function lookFrom(cookie: string | undefined): Look | null {
  const m = /(?:^|;\s*)matinee_look=(room|plain)(?:;|$)/.exec(cookie || '')
  return m ? (m[1] as Look) : null
}
