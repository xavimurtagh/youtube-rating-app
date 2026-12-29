/**
 * The first shelf: well-known videos, chosen by hand, that newcomers can rate
 * in a tap each. Ratings on the same few videos are also what lets two people
 * be compared. Client-safe rules, no database: see `lib/starterStore.ts`.
 *
 * Only ids are kept here. Titles and channels always come from the `Video`
 * table, which is refreshed inside YouTube's 30 days; the names in the comments
 * are ours, for whoever edits the list.
 */

/** Ratings a member needs before their picks begin. */
export const UNLOCK = 5

export const STARTER_TOPICS = ['classic', 'music', 'funny', 'clever', 'making', 'story'] as const
export type StarterTopic = (typeof STARTER_TOPICS)[number]

export interface Starter {
  id: string
  topic: StarterTopic
  /** Good enough to suggest to someone who hasn't seen it. */
  gem: boolean
}

const S = (id: string, topic: StarterTopic, gem = false): Starter => ({ id, topic, gem })

/** In the order they're offered: the most widely seen first, topics taken in turn. */
export const STARTERS: Starter[] = [
  S('dQw4w9WgXcQ', 'music'), // Never Gonna Give You Up
  S('_OBlgSz8sSM', 'classic'), // Charlie bit my finger
  S('h6fcK_fRYaI', 'clever', true), // The Egg
  S('Dd7FixvoKBw', 'funny', true), // Substitute Teacher
  S('0e3GPea1Tyg', 'making'), // Squid Game in real life
  S('9bZkp7q19f0', 'music'), // Gangnam Style
  S('jNQXAC9IVRw', 'classic'), // Me at the zoo
  S('kNw8V_Fkw28', 'story', true), // Hair Love
  S('xuCn8ux2gbs', 'clever', true), // history of the entire world
  S('U9DyHthJ6LA', 'funny'), // Gordon Ramsay on Hot Ones
  S('xoxhDk-hwuo', 'making', true), // Glitter bomb
  S('OPf0YbXqDm0', 'music'), // Uptown Funk
  S('J---aiyznGQ', 'classic'), // Keyboard Cat
  S('WjqiU5FgsYc', 'story', true), // The Present
  S('arj7oStGLkU', 'clever', true), // Inside the mind of a master procrastinator
  S('k1BneeJTDcU', 'funny', true), // Welcome to the Internet
  S('P73REgj-3UE', 'making', true), // Tiled roof hut
  S('ferZnZ0_rSM', 'music', true), // Anderson .Paak, Tiny Desk
  S('txqiwrbYGrs', 'classic'), // David After Dentist
  S('UF8uR6Z6KLc', 'story', true), // Steve Jobs at Stanford
  S('sNhhvQGsMEc', 'clever'), // The Fermi Paradox
  S('IJNR2EpS0jw', 'funny'), // Dumb Ways to Die
  S('IvUU8joBb1Q', 'making', true), // Marble Machine
  S('fJ9rUzIMcZQ', 'music'), // Bohemian Rhapsody
  S('2yJgwwDcgV8', 'classic'), // Nyan Cat
  S('qf66sFXCGKY', 'story', true), // Kiwi!
  S('evQsOFQju08', 'clever', true), // Is your red the same as my red?
  S('BKorP55Aqvg', 'funny', true), // The Expert
  S('hFZFjoX2cGg', 'making', true), // Squirrel-proof bird feeder
  S('CIjXUg1s5gc', 'music', true), // T-Pain, Tiny Desk
  S('dMH0bHeiRNg', 'classic'), // Evolution of Dance
  S('yDp3cB5fHXQ', 'story', true), // Plagiarism and You(Tube)
  S('MBRqu0YOH14', 'clever', true), // Optimistic Nihilism
  S('4vuW6tQ0218', 'funny'), // Dead Parrot
  S('lLWEXRAnQd0', 'making', true), // The Joy of Painting
  S('djV11Xbc914', 'music'), // Take On Me
  S('CsGYh8AacgY', 'classic'), // Charlie the Unicorn
  S('kQjtK32mGJQ', 'story', true), // Alike
  S('uD4izuDMUQA', 'clever', true), // Timelapse of the Future
  S('Z7eSGEBJu9w', 'funny', true), // Taskmaster, the first task
  S('K_7k3fnxPq0', 'making', true), // Wee Day Out
  S('QrR_gm6RqCo', 'music', true), // Mac Miller, Tiny Desk
  S('Tx1XIm6q4r4', 'classic', true), // The Mysterious Ticking Noise
  S('Cbk980jV7Ao', 'story', true), // Validation
  S('AF8d72mA41M', 'clever', true), // Why the blue LED was almost impossible
  S('w0ffwDYo00Q', 'funny', true), // Simon's Cat
  S('9WXIrnWsaCo', 'making', true), // Homemade ramen
  S('yebNIHKAC4A', 'music'), // Golden
  S('ZZ5LpwO-An4', 'classic'), // HEYYEYAAEYAAAEYAEYAA
  S('YQ_xWvX1n9g', 'story', true), // Line Goes Up
  S('st8-EY71K84', 'clever', true), // True Facts: The Octopus
  S('gWVHses2GCY', 'funny', true), // Paul Rudd on Hot Ones
  S('YOelRv7fMxY', 'making', true), // Digging a secret tunnel
  S('c0-hvjV2A5Y', 'music', true), // Fred again.., Boiler Room
  S('VF9-sEbqDvU', 'classic', true), // Marcel the Shell
  S('3FOzD4Sfgag', 'story', true), // Edgar Wright: visual comedy
  S('aircAruvnKk', 'clever', true), // But what is a neural network?
  S('bzE-IMaegzQ', 'funny', true), // Bike Lanes
  S('zFZ5jQ0yuNA', 'making', true), // Plastic gloves into grape soda
  S('dTAAsCNK7RA', 'music', true), // Here It Goes Again
  S('I2O7blSSzpI', 'story', true), // Cicada 3301
  S('0fKBhvDjuy0', 'clever', true), // Powers of Ten
  S('MHTizZ_XcUM', 'making', true), // Automatic bullseye dartboard
  S('RvRhUHTV_8k', 'music', true), // Ben Böhmer above Cappadocia
]

export const STARTER_IDS = STARTERS.map((s) => s.id)
const BY_ID = new Map(STARTERS.map((s, i) => [s.id, { ...s, place: i }]))

export const isStarter = (id: unknown): id is string => typeof id === 'string' && BY_ID.has(id)

/** How many places a topic moves for each video of it you've seen, or haven't. */
const SEEN_PULL = 2
const UNSEEN_PUSH = 5

/**
 * The next videos to ask about, most likely seen first. Someone who keeps
 * saying "haven't seen it" to one kind of video is asked about others.
 */
export function shelfOrder(ids: string[], seen: Iterable<string>, unseen: Iterable<string>): string[] {
  const done = new Set<string>()
  const lean = new Map<StarterTopic, number>()
  const count = (list: Iterable<string>, by: number) => {
    for (const id of list) {
      done.add(id)
      const s = BY_ID.get(id)
      if (s) lean.set(s.topic, (lean.get(s.topic) || 0) + by)
    }
  }
  count(seen, -SEEN_PULL)
  count(unseen, UNSEEN_PUSH)
  const place = (id: string) => {
    const s = BY_ID.get(id)!
    return s.place + (lean.get(s.topic) || 0)
  }
  return ids.filter((id) => BY_ID.has(id) && !done.has(id)).sort((a, b) => place(a) - place(b) || BY_ID.get(a)!.place - BY_ID.get(b)!.place)
}

export interface TrialRating {
  videoId: string
  score: number
}

/** Ratings from someone who hadn't signed in yet: starter videos only, whole scores, one each. */
export function cleanTrial(raw: unknown): TrialRating[] {
  if (!Array.isArray(raw)) return []
  const out = new Map<string, number>()
  for (const r of raw.slice(0, STARTERS.length * 2)) {
    const id = r && r.videoId
    const score = r && r.score
    if (isStarter(id) && Number.isInteger(score) && score >= 1 && score <= 10) out.set(id, score)
  }
  return [...out].map(([videoId, score]) => ({ videoId, score }))
}

/** Most ratings of other videos kept from friends' rooms before signing in. */
export const OTHERS_MAX = 20

/** The same, for videos that aren't starters. The server keeps only those it already holds. */
export function cleanOthers(raw: unknown): TrialRating[] {
  if (!Array.isArray(raw)) return []
  const out = new Map<string, number>()
  for (const r of raw.slice(-OTHERS_MAX)) {
    const id = r && r.videoId
    const score = r && r.score
    if (typeof id === 'string' && /^[\w-]{11}$/.test(id) && !isStarter(id) && Number.isInteger(score) && score >= 1 && score <= 10) out.set(id, score)
  }
  return [...out].map(([videoId, score]) => ({ videoId, score }))
}

/**
 * Ratings carried in a link's fragment, for moving from an app's built-in
 * browser to the real one. The part after # never reaches a server.
 */
export function packTrial(ratings: TrialRating[]): string {
  return cleanTrial(ratings)
    .map((r) => `${r.videoId}.${r.score}`)
    .join('~')
}

export function unpackTrial(hash: string): TrialRating[] {
  const m = /(?:^#?|&)kept=([\w.~-]+)(?:&|$)/.exec(hash || '')
  if (!m) return []
  return cleanTrial(
    m[1].split('~').map((part) => {
      const dot = part.lastIndexOf('.')
      return { videoId: part.slice(0, dot), score: Number(part.slice(dot + 1)) }
    })
  )
}

export interface HousePick {
  id: string
  /** The kind of video it is, if that's a kind they've scored highly; otherwise null. */
  liked: StarterTopic | null
}

/**
 * Hand-picked videos to suggest while there aren't many members' ratings to go
 * on: the kinds someone has scored highest first, but never one kind after
 * another, and never ones already dealt with.
 */
export function housePicks(ratings: TrialRating[], exclude: Set<string>): HousePick[] {
  const byTopic = new Map<StarterTopic, number[]>()
  for (const r of ratings) {
    const s = BY_ID.get(r.videoId)
    if (s) byTopic.set(s.topic, [...(byTopic.get(s.topic) || []), r.score])
  }
  const average = (t: StarterTopic) => {
    const scores = byTopic.get(t)
    return scores ? scores.reduce((a, b) => a + b, 0) / scores.length : null
  }
  // Unrated kinds sit at a middling 7, and one rating only moves a kind part of the way.
  const liking = (t: StarterTopic) => {
    const n = byTopic.get(t)?.length || 0
    return ((average(t) ?? 7) * n + 14) / (n + 2)
  }
  const rated = new Set(ratings.map((r) => r.videoId))
  // Lesser-known ones first: they're the ones worth being told about.
  const left = STARTERS.filter((s) => s.gem && !rated.has(s.id) && !exclude.has(s.id))
    .map((s) => ({ s, rank: liking(s.topic) + BY_ID.get(s.id)!.place / STARTERS.length }))
    .sort((a, b) => b.rank - a.rank)
  const shown = new Map<StarterTopic, number>()
  const out: HousePick[] = []
  while (left.length) {
    const worth = (x: (typeof left)[number]) => x.rank - (shown.get(x.s.topic) || 0)
    let best = 0
    for (let i = 1; i < left.length; i++) if (worth(left[i]) > worth(left[best])) best = i
    const [{ s }] = left.splice(best, 1)
    shown.set(s.topic, (shown.get(s.topic) || 0) + 1)
    out.push({ id: s.id, liked: (average(s.topic) ?? 0) >= 8 ? s.topic : null })
  }
  return out
}
