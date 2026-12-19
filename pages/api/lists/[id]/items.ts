import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../../../lib/prisma'
import { getUser } from '../../../../lib/auth'
import { enforceRateLimit } from '../../../../lib/rateLimit'
import { ensureVideo, LIMITED_MESSAGE } from '../../../../lib/videos'
import { cleanListNote, cleanTier, LIST_ITEMS_MAX, sameIds } from '../../../../lib/lists'
import { findList, viewList } from '../../../../lib/listStore'
import { cleanVideoId } from '../../../../utils/videoUtils'

/**
 * The owner's changes to a list's videos.
 * POST    add { videoId, note? } at the end
 * PATCH   { order: [videoId, ...] } to reorder, or { videoId, note?, tier? } to change a note or a tier
 * DELETE  ?videoId= to take one out
 * Each answers with the whole list, as GET /api/lists/[id] would.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const me = await getUser(req, res)
  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `list-items:${me.id}`, limit: 120, windowMs: 60_000 }))) return

  const id = typeof req.query.id === 'string' ? req.query.id.slice(0, 64) : ''
  try {
    const list = await findList(id)
    if (!list || list.userId !== me.id) return res.status(404).json({ error: 'Not found' })

    if (req.method === 'POST') {
      const videoId = cleanVideoId(req.body?.videoId)
      if (!videoId) return res.status(400).json({ error: 'That doesn’t look like a YouTube link.' })
      const existing = await prisma.listItem.findMany({ where: { listId: list.id }, select: { videoId: true, position: true } })
      if (existing.some((i) => i.videoId === videoId)) return res.status(409).json({ error: 'That one’s on the list already.' })
      if (existing.length >= LIST_ITEMS_MAX) return res.status(400).json({ error: `A list holds up to ${LIST_ITEMS_MAX} videos.` })
      const found = await ensureVideo(videoId, req.body?.hints || {}, me.id)
      if (found === 'limited') return res.status(429).json({ error: LIMITED_MESSAGE })
      if (found === 'missing') return res.status(400).json({ error: 'We couldn’t find that video on YouTube.' })
      const position = existing.reduce((m, i) => Math.max(m, i.position), 0) + 1
      await prisma.$transaction([
        prisma.listItem.create({ data: { listId: list.id, videoId, position, note: cleanListNote(req.body?.note) } }),
        prisma.list.update({ where: { id: list.id }, data: { updatedAt: new Date() } }),
      ])
      return res.status(200).json(await viewList(list.id, me))
    }

    if (req.method === 'PATCH') {
      if (req.body?.order !== undefined) {
        const current = await prisma.listItem.findMany({ where: { listId: list.id }, orderBy: { position: 'asc' }, select: { videoId: true } })
        const order = sameIds(
          current.map((c) => c.videoId),
          req.body.order
        )
        if (!order) return res.status(400).json({ error: 'That order doesn’t match the list. Reload and try again.' })
        await prisma.$transaction([
          ...order.map((videoId, i) =>
            prisma.listItem.update({ where: { listId_videoId: { listId: list.id, videoId } }, data: { position: i + 1 } })
          ),
          prisma.list.update({ where: { id: list.id }, data: { updatedAt: new Date() } }),
        ])
        return res.status(200).json(await viewList(list.id, me))
      }
      const videoId = cleanVideoId(req.body?.videoId)
      const data: { note?: string | null; tier?: string | null } = {}
      if (req.body?.note !== undefined) data.note = cleanListNote(req.body.note)
      if (req.body?.tier !== undefined) {
        const tier = cleanTier(req.body.tier)
        if (tier === undefined) return res.status(400).json({ error: 'Tiers go from S to D.' })
        data.tier = tier
      }
      if (!videoId || !Object.keys(data).length) return res.status(400).json({ error: 'Nothing to change.' })
      const { count } = await prisma.listItem.updateMany({ where: { listId: list.id, videoId }, data })
      if (!count) return res.status(404).json({ error: 'Not found' })
      return res.status(200).json(await viewList(list.id, me))
    }

    if (req.method === 'DELETE') {
      const videoId = cleanVideoId(req.query.videoId)
      if (!videoId) return res.status(400).json({ error: 'Nothing to take out.' })
      await prisma.listItem.deleteMany({ where: { listId: list.id, videoId } })
      await prisma.list.update({ where: { id: list.id }, data: { updatedAt: new Date() } })
      return res.status(200).json(await viewList(list.id, me))
    }
  } catch (error) {
    console.error('list items failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }

  res.setHeader('Allow', 'POST, PATCH, DELETE')
  return res.status(405).json({ error: 'Method not allowed' })
}
