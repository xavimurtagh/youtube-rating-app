import type { NextApiRequest, NextApiResponse } from 'next'
import { POLLS } from '../../lib/polls'
import { publicPaths, sitemapXml } from '../../lib/searchPages'
import { siteOrigin } from '../../lib/site'

/** /sitemap.xml: the public pages, for search engines. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', ['GET', 'HEAD'])
    return res.status(405).end()
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600')
  return res.status(200).send(sitemapXml(siteOrigin(req), publicPaths(POLLS)))
}
