// Server-only: the site's public address, for links that leave the site
// (link previews, share links built on the server). NEXTAUTH_URL is the
// canonical one; Vercel's production domain is the fallback.
export function siteOrigin(req) {
  const fromEnv =
    process.env.NEXTAUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const host = req && req.headers && req.headers.host;
  return host ? `https://${host}` : '';
}
