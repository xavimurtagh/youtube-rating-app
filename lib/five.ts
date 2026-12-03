import { cleanVideoId } from '../utils/videoUtils'

/**
 * Your five: five videos and five creators, in order, each with an optional
 * line in the member's own words. Client-safe: the editor, the card and the
 * API all use these rules.
 */

export const FIVE = 5
export const NOTE_MAX = 80

export type FiveKind = 'video' | 'creator'
export interface FiveInputItem {
  videoId: string
  note: string | null
}
export interface FiveInput {
  videos: FiveInputItem[]
  creators: FiveInputItem[]
}

/** A note as stored: one line, trimmed, capped; empty means none. */
export function cleanNote(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const line = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX)
  return line || null
}

function parseList(value: unknown): FiveInputItem[] | null {
  if (value == null) return []
  if (!Array.isArray(value) || value.length > FIVE) return null
  const seen = new Set<string>()
  const out: FiveInputItem[] = []
  for (const raw of value) {
    const videoId = cleanVideoId(raw && typeof raw === 'object' ? (raw as any).videoId : raw)
    if (!videoId) return null
    if (seen.has(videoId)) continue
    seen.add(videoId)
    out.push({ videoId, note: cleanNote(raw && typeof raw === 'object' ? (raw as any).note : null) })
  }
  return out
}

/** Reads a save request: at most five of each, valid ids, no repeats. */
export function parseFiveInput(body: unknown): { ok: boolean; value?: FiveInput; error?: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const videos = parseList(b.videos)
  const creators = parseList(b.creators)
  if (!videos || !creators) return { ok: false, error: 'Choose up to five videos and five creators.' }
  return { ok: true, value: { videos, creators } }
}

/** The year a five is "for": the one just ending, so January still means last year. */
export function fiveYear(now: Date = new Date()): number {
  return now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear()
}

export type FiveHeading = 'five' | 'watch' | 'year'

/** The card's heading, as two lines: the second is set in italics. */
export function fiveHeading(kind: FiveHeading, now: Date = new Date()): [string, string] {
  if (kind === 'watch') return ['Five I’d make', 'you watch']
  if (kind === 'year') return [`My ${fiveYear(now)}`, 'in five']
  return ['My', 'five']
}

/**
 * Creators from the videos you've rated: one entry per channel, held by your
 * best-rated video of theirs, most-rated channels first.
 */
export function creatorsFromRatings(
  rows: { videoId: string; score: number; channel: string; channelId?: string | null }[]
): { key: string; name: string; videoId: string; channelId: string | null; count: number; average: number }[] {
  const groups = new Map<string, { key: string; name: string; videoId: string; channelId: string | null; count: number; total: number; best: number }>()
  for (const r of rows) {
    const name = (r.channel || '').trim()
    if (!name) continue
    const key = r.channelId || `name:${name.toLowerCase()}`
    const g = groups.get(key)
    if (!g) {
      groups.set(key, { key, name, videoId: r.videoId, channelId: r.channelId || null, count: 1, total: r.score, best: r.score })
    } else {
      g.count += 1
      g.total += r.score
      if (r.score > g.best) {
        g.best = r.score
        g.videoId = r.videoId
      }
    }
  }
  return [...groups.values()]
    .map(({ total, best, ...g }) => ({ ...g, average: Math.round((total / g.count) * 10) / 10 }))
    .sort((a, b) => b.count - a.count || b.average - a.average || a.name.localeCompare(b.name))
}
