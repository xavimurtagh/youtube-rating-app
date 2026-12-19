import { prisma } from './prisma'
import { isAdmin } from './admin'
import { canViewList, listOwnerName } from './lists'
import { durationSeconds } from './format'

/** The database side of lists. Titles and lengths always come from Video. */

export async function findList(id: string) {
  if (typeof id !== 'string' || id.length > 64) return null
  return prisma.list.findUnique({
    where: { id },
    include: { user: { select: { id: true, name: true, publicProfile: true } } },
  })
}

type Viewer = { id: string; email?: string | null } | null

/** A list as its viewer may see it, or null if they may not. */
export async function viewList(id: string, viewer: Viewer) {
  const list = await findList(id)
  if (!list) return null
  const admin = isAdmin(viewer as any)
  if (!canViewList(list, viewer, { admin })) return null
  const mine = !!viewer && viewer.id === list.userId

  const [items, saveCount, saved] = await Promise.all([
    prisma.listItem.findMany({
      where: { listId: list.id },
      orderBy: { position: 'asc' },
      include: { video: { select: { title: true, channel: true, duration: true, available: true } } },
    }),
    prisma.savedList.count({ where: { listId: list.id } }),
    viewer && !mine ? prisma.savedList.findUnique({ where: { userId_listId: { userId: viewer.id, listId: list.id } } }) : null,
  ])

  const rows = items.map((i, n) => ({
    position: n + 1,
    videoId: i.videoId,
    note: i.note,
    tier: i.tier,
    title: i.video.available ? i.video.title : 'No longer on YouTube',
    channel: i.video.available ? i.video.channel : '',
    duration: i.video.available ? i.video.duration : null,
    available: i.video.available,
  }))
  const totalSeconds = rows.reduce((sum, r) => sum + (durationSeconds(r.duration) || 0), 0)
  const ownerName = listOwnerName(list.user, mine)

  return {
    id: list.id,
    title: list.title,
    description: list.description,
    isPublic: list.isPublic,
    layout: list.layout === 'tiers' ? 'tiers' : 'ranked',
    hidden: !!list.hiddenAt,
    owner: { id: ownerName ? list.user.id : null, name: ownerName },
    mine,
    admin,
    saved: !!saved,
    saveCount,
    items: rows,
    totalSeconds,
    updatedAt: list.updatedAt.toISOString(),
  }
}

/** A member's lists in brief: all of their own, or someone else's public ones. */
export async function listsOf(userId: string, { all = false } = {}) {
  const lists = await prisma.list.findMany({
    where: all ? { userId } : { userId, isPublic: true, hiddenAt: null },
    orderBy: { updatedAt: 'desc' },
    take: 100,
    select: { id: true, title: true, isPublic: true, layout: true, updatedAt: true, _count: { select: { items: true, saves: true } } },
  })
  return lists.map((l) => ({
    id: l.id,
    title: l.title,
    isPublic: l.isPublic,
    tiers: l.layout === 'tiers',
    count: l._count.items,
    saves: l._count.saves,
    updatedAt: l.updatedAt.toISOString(),
  }))
}

/** Lists a member saved, still public and still up. */
export async function savedListsOf(userId: string) {
  const rows = await prisma.savedList.findMany({
    where: { userId, list: { isPublic: true, hiddenAt: null } },
    orderBy: { savedAt: 'desc' },
    take: 100,
    select: {
      list: {
        select: {
          id: true,
          title: true,
          updatedAt: true,
          user: { select: { name: true, publicProfile: true } },
          _count: { select: { items: true } },
        },
      },
    },
  })
  return rows.map(({ list }) => ({
    id: list.id,
    title: list.title,
    count: list._count.items,
    by: list.user.publicProfile ? list.user.name : null,
    updatedAt: list.updatedAt.toISOString(),
  }))
}
