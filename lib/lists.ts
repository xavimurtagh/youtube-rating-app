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
