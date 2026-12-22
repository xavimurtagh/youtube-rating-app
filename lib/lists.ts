/**
 * Lists members make, share and save. Client-safe rules: lengths, caps, and
 * who may see what. Items keep only video ids; titles come from Video.
 */

export const LIST_TITLE_MAX = 80
export const LIST_DESCRIPTION_MAX = 280
export const LIST_NOTE_MAX = 200
export const LIST_ITEMS_MAX = 100
export const LISTS_PER_MEMBER = 50

function oneLine(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const line = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
  return line || null
}

export const cleanListTitle = (value: unknown) => oneLine(value, LIST_TITLE_MAX)
export const cleanListDescription = (value: unknown) => oneLine(value, LIST_DESCRIPTION_MAX)
export const cleanListNote = (value: unknown) => oneLine(value, LIST_NOTE_MAX)

export interface ListAccess {
  userId: string
  isPublic: boolean
  hiddenAt: Date | string | null
}

/**
 * Who can open a list: its owner always; an admin always (to review it);
 * anyone else only while it's public and hasn't been taken down.
 */
export function canViewList(list: ListAccess, viewer: { id: string } | null, { admin = false } = {}): boolean {
  if (viewer && viewer.id === list.userId) return true
  if (admin) return true
  return list.isPublic && !list.hiddenAt
}

/** The owner's name is shown only when their profile is public. */
export function listOwnerName(owner: { name: string; publicProfile: boolean }, viewerIsOwner: boolean): string | null {
  if (viewerIsOwner || owner.publicProfile) return owner.name
  return null
}

/** A new order for a list's videos: the same ids, each once, in the order given. */
export function sameIds(current: string[], next: unknown): string[] | null {
  if (!Array.isArray(next) || next.length !== current.length) return null
  const want = new Set(current)
  const seen = new Set<string>()
  for (const id of next) {
    if (typeof id !== 'string' || !want.has(id) || seen.has(id)) return null
    seen.add(id)
  }
  return next as string[]
}

/** A list is either a running order, or a tier list: S at the top, D at the bottom. */
export const LIST_LAYOUTS = ['ranked', 'tiers'] as const
export type ListLayout = (typeof LIST_LAYOUTS)[number]
export const TIERS = ['S', 'A', 'B', 'C', 'D'] as const
export type Tier = (typeof TIERS)[number]

/** A known layout, or null for anything else. */
export function cleanLayout(value: unknown): ListLayout | null {
  return typeof value === 'string' && (LIST_LAYOUTS as readonly string[]).includes(value) ? (value as ListLayout) : null
}

/**
 * A tier from a request: one of S to D (either case), null to take a video out
 * of its tier, or undefined for anything else, which the API refuses.
 */
export function cleanTier(value: unknown): Tier | null | undefined {
  if (value === null || value === '') return null
  if (typeof value !== 'string') return undefined
  const t = value.trim().toUpperCase()
  return (TIERS as readonly string[]).includes(t) ? (t as Tier) : undefined
}

/**
 * A tier list's videos in their tiers, S first, each tier in list order, then
 * the ones not placed yet. Empty tiers are left out.
 */
export function groupByTier<T extends { tier?: string | null }>(items: T[]): { tier: Tier | null; items: T[] }[] {
  const groups: { tier: Tier | null; items: T[] }[] = TIERS.map((tier) => ({ tier, items: [] as T[] }))
  const unplaced: T[] = []
  for (const item of items) {
    const group = groups.find((g) => g.tier === item.tier)
    if (group) group.items.push(item)
    else unplaced.push(item)
  }
  return [...groups.filter((g) => g.items.length), ...(unplaced.length ? [{ tier: null, items: unplaced }] : [])]
}

/**
 * Moving a video up or down a tier list: it swaps with its neighbour in the
 * same tier, so the arrows never move it into another tier. Returns the new
 * order of every video id, or null if there's nowhere to go.
 */
export function moveWithinTier(items: { videoId: string; tier?: string | null }[], index: number, by: -1 | 1): string[] | null {
  const me = items[index]
  if (!me) return null
  const sameTier = (x: { tier?: string | null }) => (x.tier || null) === (me.tier || null)
  let j = index + by
  while (j >= 0 && j < items.length && !sameTier(items[j])) j += by
  if (j < 0 || j >= items.length) return null
  const order = items.map((x) => x.videoId)
  ;[order[index], order[j]] = [order[j], order[index]]
  return order
}
