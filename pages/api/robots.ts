import type { NextApiRequest, NextApiResponse } from 'next'
import { robotsTxt } from '../../lib/searchPages'
import { siteOrigin } from '../../lib/site'

/** /robots.txt. Served from here so the sitemap's address follows NEXTAUTH_URL. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', ['GET', 'HEAD'])
    return res.status(405).end()
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600')
  return res.status(200).send(robotsTxt(siteOrigin(req)))
}
