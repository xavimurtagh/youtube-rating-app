import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../../../lib/prisma'
import { getUser } from '../../../../lib/auth'
import { isAdmin } from '../../../../lib/admin'
import { enforceRateLimit, clientIp } from '../../../../lib/rateLimit'
import { cleanLayout, cleanListDescription, cleanListTitle } from '../../../../lib/lists'
import { findList, viewList } from '../../../../lib/listStore'

/**
 * GET     a list, if the viewer may see it
 * PATCH   the owner changes { title?, description?, isPublic?, layout? }; an admin can set { hidden }
 * DELETE  the owner deletes it
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const me = await getUser(req, res)
  const id = typeof req.query.id === 'string' ? req.query.id.slice(0, 64) : ''

  if (req.method === 'GET') {
    if (!(await enforceRateLimit(req, res, { id: `list-read:${me?.id || clientIp(req)}`, limit: 120, windowMs: 60_000 }))) return
    try {
      const list = await viewList(id, me)
      if (!list) return res.status(404).json({ error: 'Not found' })
      return res.status(200).json(list)
    } catch (error) {
      console.error('list read failed:', error)
      return res.status(500).json({ error: 'Something went wrong' })
    }
  }

  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `list-write:${me.id}`, limit: 60, windowMs: 60_000 }))) return

  try {
    const list = await findList(id)
    const admin = isAdmin(me)
    if (!list || (list.userId !== me.id && !admin)) return res.status(404).json({ error: 'Not found' })

    if (req.method === 'PATCH') {
      const data: Record<string, unknown> = {}
      if (list.userId === me.id) {
        if (req.body?.title !== undefined) {
          const title = cleanListTitle(req.body.title)
          if (!title) return res.status(400).json({ error: 'Give the list a title.' })
          data.title = title
        }
        if (req.body?.description !== undefined) data.description = cleanListDescription(req.body.description)
        if (typeof req.body?.isPublic === 'boolean') data.isPublic = req.body.isPublic
        if (req.body?.layout !== undefined) {
          const layout = cleanLayout(req.body.layout)
          if (!layout) return res.status(400).json({ error: 'Nothing to change.' })
          data.layout = layout
        }
      }
      if (admin && typeof req.body?.hidden === 'boolean') data.hiddenAt = req.body.hidden ? new Date() : null
      if (!Object.keys(data).length) return res.status(400).json({ error: 'Nothing to change.' })
      await prisma.list.update({ where: { id: list.id }, data })
      return res.status(200).json(await viewList(list.id, me))
    }

    if (req.method === 'DELETE') {
      if (list.userId !== me.id) return res.status(404).json({ error: 'Not found' })
      await prisma.list.delete({ where: { id: list.id } })
      return res.status(200).json({ deleted: true })
    }
  } catch (error) {
    console.error('list write failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }

  res.setHeader('Allow', 'GET, PATCH, DELETE')
  return res.status(405).json({ error: 'Method not allowed' })
}
