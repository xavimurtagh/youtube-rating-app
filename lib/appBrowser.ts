/**
 * Links opened from inside TikTok, Instagram and the like open in the app's own
 * built-in browser, where Google refuses to sign anyone in ("disallowed_useragent").
 * This tells which app it is, so sign-in can point people to their real browser.
 */
const APPS: [RegExp, string][] = [
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'],
  [/Instagram/i, 'Instagram'],
  [/Barcelona/, 'Threads'],
  [/FBAN|FBAV|FB_IAB/, 'Facebook'],
  [/Snapchat/i, 'Snapchat'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/Pinterest\//i, 'Pinterest'],
  [/\bReddit\//i, 'Reddit'],
]

/** The app whose built-in browser this is, 'this app' if it's one we can't name, or null for a real browser. */
export function appBrowser(userAgent: string): string | null {
  const ua = userAgent || ''
  for (const [re, name] of APPS) if (re.test(ua)) return name
  // Android marks every embedded browser. iPhones don't, and a page added to
  // the home screen there looks the same, so only named apps count.
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return 'this app'
  return null
}

export const isAndroid = (userAgent: string) => /Android/.test(userAgent || '')

/** An Android link that asks the phone's own browser to open the page. */
export function androidLink(url: string): string {
  const u = new URL(url)
  return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=${u.protocol.replace(':', '')};action=android.intent.action.VIEW;end`
}
