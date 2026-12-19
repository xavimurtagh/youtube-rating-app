import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../../lib/prisma'
import { getUser } from '../../../lib/auth'
import { enforceRateLimit, clientIp } from '../../../lib/rateLimit'
import { ensureVideo, LIMITED_MESSAGE } from '../../../lib/videos'
import { cleanLayout, cleanListDescription, cleanListTitle, LISTS_PER_MEMBER } from '../../../lib/lists'
import { listsOf, savedListsOf } from '../../../lib/listStore'
import { cleanVideoId } from '../../../utils/videoUtils'

/**
 * GET ?user=me|<id>  your lists and the lists you saved, or someone's public lists
 * POST               make a list: { title, description?, isPublic?, layout?, videoId? }
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const me = await getUser(req, res)

  if (req.method === 'GET') {
    if (!(await enforceRateLimit(req, res, { id: `lists-read:${me?.id || clientIp(req)}`, limit: 120, windowMs: 60_000 }))) return
    const wanted = typeof req.query.user === 'string' ? req.query.user.slice(0, 64) : 'me'
    try {
      if (wanted === 'me' || (me && wanted === me.id)) {
        if (!me) return res.status(401).json({ error: 'Unauthorized' })
        const [lists, saved] = await Promise.all([listsOf(me.id, { all: true }), savedListsOf(me.id)])
        // ?contains=<videoId>: which of your lists already have it (for "Add to a list").
        const contains = cleanVideoId(req.query.contains)
        if (contains) {
          const rows = await prisma.listItem.findMany({ where: { videoId: contains, list: { userId: me.id } }, select: { listId: true } })
          const has = new Set(rows.map((r) => r.listId))
          return res.status(200).json({ lists: lists.map((l) => ({ ...l, has: has.has(l.id) })), saved })
        }
        return res.status(200).json({ lists, saved })
      }
      const owner = await prisma.user.findUnique({ where: { id: wanted }, select: { id: true, publicProfile: true } })
      if (!owner || !owner.publicProfile) return res.status(404).json({ error: 'Not found' })
      return res.status(200).json({ lists: await listsOf(owner.id) })
    } catch (error) {
      console.error('lists read failed:', error)
      return res.status(500).json({ error: 'Something went wrong' })
    }
  }

  if (req.method === 'POST') {
    if (!me) return res.status(401).json({ error: 'Unauthorized' })
    if (!(await enforceRateLimit(req, res, { id: `lists-create:${me.id}`, limit: 20, windowMs: 3_600_000 }))) return
    const title = cleanListTitle(req.body?.title)
    if (!title) return res.status(400).json({ error: 'Give the list a title.' })
    const description = cleanListDescription(req.body?.description)
    const isPublic = req.body?.isPublic !== false
    const layout = cleanLayout(req.body?.layout) || 'ranked'
    const videoId = req.body?.videoId == null ? null : cleanVideoId(req.body.videoId)
    if (req.body?.videoId != null && !videoId) return res.status(400).json({ error: 'That doesn’t look like a YouTube link.' })
    try {
      if ((await prisma.list.count({ where: { userId: me.id } })) >= LISTS_PER_MEMBER) {
        return res.status(400).json({ error: `You have ${LISTS_PER_MEMBER} lists already. Delete one to make room.` })
      }
      if (videoId) {
        const found = await ensureVideo(videoId, {}, me.id)
        if (found === 'limited') return res.status(429).json({ error: LIMITED_MESSAGE })
        if (found === 'missing') return res.status(400).json({ error: 'We couldn’t find that video on YouTube.' })
      }
      const list = await prisma.list.create({
        data: {
          userId: me.id,
          title,
          description,
          isPublic,
          layout,
          ...(videoId ? { items: { create: { videoId, position: 1 } } } : {}),
        },
        select: { id: true },
      })
      return res.status(201).json({ id: list.id })
    } catch (error) {
      console.error('list create failed:', error)
      return res.status(500).json({ error: 'Something went wrong' })
    }
  }

  res.setHeader('Allow', 'GET, POST')
  return res.status(405).json({ error: 'Method not allowed' })
}
