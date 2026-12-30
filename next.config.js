/** @type {import('next').NextConfig} */

// Content Security Policy: only our own scripts plus YouTube's player API,
// YouTube's player in frames, and images from YouTube and Google avatars.
// Cloudflare Turnstile (the "are you a person?" check) is allowed only when a
// site key is configured. 'unsafe-inline' for scripts covers next-themes'
// small no-flash script; the next step is a nonce-based policy (see the
// roadmap). Development needs eval.
const dev = process.env.NODE_ENV !== 'production';
const turnstile = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? ' https://challenges.cloudflare.com' : '';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://www.youtube.com https://s.ytimg.com${turnstile}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com https://*.googleusercontent.com",
  "font-src 'self' data:",
  `frame-src https://www.youtube-nocookie.com https://www.youtube.com${turnstile}`,
  `connect-src 'self'${dev ? ' ws: wss:' : ''}`,
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // YouTube's player needs to know which site it's embedded on.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // CLAUDE.md is ours; without this the dev server writes an AGENTS.md of its own.
  agentRules: false,
  devIndicators: false, // It would sit in the design-review screenshots.
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
  async rewrites() {
    return [
      // RFC 9116: where security researchers look for a contact.
      { source: '/.well-known/security.txt', destination: '/api/security-txt' },
      // For search engines (lib/searchPages.ts).
      { source: '/robots.txt', destination: '/api/robots' },
      { source: '/sitemap.xml', destination: '/api/sitemap' },
    ];
  },
};

module.exports = nextConfig;
