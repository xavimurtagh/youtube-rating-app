import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../../../lib/prisma'
import { getUser } from '../../../../lib/auth'
import { enforceRateLimit } from '../../../../lib/rateLimit'
import { canViewList } from '../../../../lib/lists'
import { findList } from '../../../../lib/listStore'

/** POST saves someone's public list to your lists; DELETE lets it go. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    res.setHeader('Allow', 'POST, DELETE')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const me = await getUser(req, res)
  if (!me) return res.status(401).json({ error: 'Unauthorized' })
  if (!(await enforceRateLimit(req, res, { id: `list-save:${me.id}`, limit: 60, windowMs: 60_000 }))) return

  const id = typeof req.query.id === 'string' ? req.query.id.slice(0, 64) : ''
  try {
    const list = await findList(id)
    if (!list || list.userId === me.id || !canViewList(list, me)) return res.status(404).json({ error: 'Not found' })
    if (req.method === 'POST') {
      await prisma.savedList.upsert({
        where: { userId_listId: { userId: me.id, listId: list.id } },
        create: { userId: me.id, listId: list.id },
        update: {},
      })
    } else {
      await prisma.savedList.deleteMany({ where: { userId: me.id, listId: list.id } })
    }
    const saveCount = await prisma.savedList.count({ where: { listId: list.id } })
    return res.status(200).json({ saved: req.method === 'POST', saveCount })
  } catch (error) {
    console.error('list save failed:', error)
    return res.status(500).json({ error: 'Something went wrong' })
  }
}
