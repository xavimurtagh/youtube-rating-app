import { describe, it, expect } from 'vitest'
import { androidLink, appBrowser } from '../lib/appBrowser'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'

describe('knowing an app’s built-in browser', () => {
  it('spots the ones our links are opened in', () => {
    expect(appBrowser(`${IPHONE} Mobile/22B83 musical_ly_37.0.0 BytedanceWebview/d8a21c6`)).toBe('TikTok')
    expect(appBrowser(`${IPHONE} Mobile/22B83 Instagram 357.0.0 (iPhone15,2)`)).toBe('Instagram')
    expect(appBrowser(`${IPHONE} Mobile/22B83 [FBAN/FBIOS;FBAV/489.0]`)).toBe('Facebook')
    expect(appBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36')).toBe('this app')
  })

  it('leaves real browsers alone, and the site added to a home screen', () => {
    for (const ua of [
      `${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`,
      `${IPHONE} CriOS/130.0 Mobile/15E148 Safari/604.1`,
      `${IPHONE} Mobile/15E148`,
      'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      '',
    ]) expect(appBrowser(ua)).toBeNull()
  })

  it('writes an Android link that keeps the whole address', () => {
    expect(androidLink('https://example.com/polls/2026?utm_source=tiktok#kept=abc.9')).toBe(
      'intent://example.com/polls/2026?utm_source=tiktok#kept=abc.9#Intent;scheme=https;action=android.intent.action.VIEW;end'
    )
  })
})
