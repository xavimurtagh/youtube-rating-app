/**
 * "More like this": what the people who loved a video also loved. Built only
 * from members' ratings (never YouTube's numbers), and only from members who
 * let their ratings shape picks. Client-safe and pure; the database side is in
 * pages/api/video/[id]/similar.ts.
 */

export const LOVED = 8

export interface FanRating {
  userId: string
  videoId: string
  score: number
}

export interface Similar {
  videoId: string
  fans: number
  average: number
}

/**
 * Ranks the other videos the fans loved: more fans first, then a higher
 * average pulled towards 8.5 so one 10 can't beat five 9s. Needs `minFans`
 * people in common before a video counts as "like this".
 */
export function rankSimilar(
  ratings: FanRating[],
  { exclude = new Set<string>(), minFans = 2, limit = 6 }: { exclude?: Set<string>; minFans?: number; limit?: number } = {}
): Similar[] {
  const byVideo = new Map<string, { users: Set<string>; total: number }>()
  for (const r of ratings) {
    if (r.score < LOVED || exclude.has(r.videoId)) continue
    const v = byVideo.get(r.videoId) || { users: new Set<string>(), total: 0 }
    if (v.users.has(r.userId)) continue
    v.users.add(r.userId)
    v.total += r.score
    byVideo.set(r.videoId, v)
  }
  const PRIOR = 3
  return [...byVideo]
    .filter(([, v]) => v.users.size >= minFans)
    .map(([videoId, v]) => ({
      videoId,
      fans: v.users.size,
      average: Math.round((v.total / v.users.size) * 10) / 10,
      weighted: (v.total + PRIOR * 8.5) / (v.users.size + PRIOR),
    }))
    .sort((a, b) => b.fans - a.fans || b.weighted - a.weighted || a.videoId.localeCompare(b.videoId))
    .slice(0, limit)
    .map(({ weighted, ...rest }) => rest)
}

/** The reason line: "4 people who loved this also loved it". */
export function similarReason(fans: number): string {
  return fans === 1 ? 'Someone who loved this also loved it' : `${fans} people who loved this also loved it`
}
