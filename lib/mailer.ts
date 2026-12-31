import { createHmac, timingSafeEqual } from 'crypto'
import { BRAND } from './brand'
import { isEmailKind, type EmailKind } from './email'
import type { Mail } from './emailTemplates'

/**
 * Sending mail, through Resend's REST API (https://resend.com), and the signed
 * links that stop it. Without RESEND_API_KEY and MAIL_FROM nothing is sent and
 * nobody is offered emails. Server-only.
 */

const API = 'https://api.resend.com/emails/batch'
/** The most Resend takes in one call. */
export const BATCH_MAX = 100

/** What's still missing before mail can be sent, by name only. */
export function mailMissing(): string[] {
  return ['RESEND_API_KEY', 'MAIL_FROM', 'NEXTAUTH_SECRET'].filter((k) => !process.env[k]?.trim())
}

export const mailReady = () => mailMissing().length === 0

export const mailPostal = () => process.env.MAIL_POSTAL_ADDRESS?.trim() || null

/** Emails one daily run may send. Resend's free plan allows 100 a day. */
export function mailDaily(): number {
  const n = Number(process.env.MAIL_DAILY)
  return Number.isInteger(n) && n > 0 ? n : 100
}

// ---------- links that stop emails ---------------------------------------------

function sign(userId: string, kind: EmailKind, key: string): string {
  return createHmac('sha256', key).update(`stop-email.${userId}.${kind}`).digest('base64url')
}

/** Good for as long as the account is: an unsubscribe link must not expire. */
export function stopToken(userId: string, kind: EmailKind, key: string = process.env.NEXTAUTH_SECRET || ''): string {
  return `${userId}.${kind}.${sign(userId, kind, key)}`
}

export function readStopToken(raw: unknown, key: string = process.env.NEXTAUTH_SECRET || ''): { userId: string; kind: EmailKind } | null {
  if (!key || typeof raw !== 'string' || raw.length > 200) return null
  const [userId, kind, signature, ...rest] = raw.split('.')
  if (!userId || !signature || rest.length || !isEmailKind(kind)) return null
  const expected = Buffer.from(sign(userId, kind, key))
  const given = Buffer.from(signature)
  return given.length === expected.length && timingSafeEqual(given, expected) ? { userId, kind } : null
}

/** The page behind "Stop poll news", which asks first: mail scanners open every link. */
export const stopPage = (origin: string, token: string) => `${origin}/stop-emails?t=${encodeURIComponent(token)}`
/** Where a mail app's own Unsubscribe button posts (RFC 8058). */
const stopApi = (origin: string, token: string) => `${origin}/api/email/stop?t=${encodeURIComponent(token)}`

// ---------- sending ------------------------------------------------------------

export interface Letter {
  to: string
  mail: Mail
  /** This member's signed stop link, for the List-Unsubscribe header. */
  token: string
}

/** 'unsure' means it may have gone: treat it as sent rather than risk sending twice. */
export interface SendResult {
  outcome: 'sent' | 'refused' | 'unsure'
  /** For logs and the admin page. Never holds an address. */
  problem?: string
}

/** What the service said, with any address taken out. */
const tidy = (s: unknown) => String(s || '').replace(/[^\s<>"'(),;]+@[^\s<>"'(),;]+/g, '(address)').slice(0, 200)

/**
 * Sends up to BATCH_MAX emails in one call. A bad address among them doesn't
 * hold up the rest. `once` names the batch, so trying again after a dropped
 * connection can't send it twice.
 */
export async function sendLetters(letters: Letter[], origin: string, once: string, fetcher: typeof fetch = fetch): Promise<SendResult> {
  if (!mailReady()) return { outcome: 'refused', problem: `Not set: ${mailMissing().join(', ')}.` }
  if (letters.length === 0) return { outcome: 'sent' }
  const body = JSON.stringify(
    letters.slice(0, BATCH_MAX).map((l) => ({
      from: process.env.MAIL_FROM!.trim(),
      to: [l.to],
      reply_to: BRAND.contact,
      subject: l.mail.subject,
      html: l.mail.html,
      text: l.mail.text,
      headers: {
        'List-Unsubscribe': `<${stopApi(origin, l.token)}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }))
  )
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetcher(API, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': once,
          'x-batch-validation': 'permissive',
        },
        body,
        signal: AbortSignal.timeout(10_000),
      })
      const reply: any = await res.json().catch(() => null)
      if (res.ok) {
        const failed = Array.isArray(reply?.errors) ? reply.errors : []
        return { outcome: 'sent', ...(failed.length ? { problem: `${failed.length} refused: ${tidy(failed[0]?.message)}` } : {}) }
      }
      const problem = `Resend answered ${res.status}${reply?.name ? ` (${tidy(reply.name)})` : ''}: ${tidy(reply?.message)}`
      if (res.status >= 500 && attempt < 2) continue
      return { outcome: 'refused', problem }
    } catch {
      if (attempt < 2) continue
      return { outcome: 'unsure', problem: 'Resend didn’t answer in time.' }
    }
  }
}
