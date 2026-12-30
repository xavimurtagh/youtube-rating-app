import { UNLOCK } from './starters';
import { visitSource } from './steps';

/**
 * Counts how far a visit gets (lib/steps.ts). Each step is counted once for
 * each tab. What's kept, in the tab and only until it closes, is where the
 * visit came from and which steps have been counted: no id, and nothing that
 * says it's the same person tomorrow.
 */
const KEY = 'matinee_steps';

// Read as the page loads, before anything tidies the address.
const landed =
  typeof window === 'undefined'
    ? null
    : { search: window.location.search, pathname: window.location.pathname, hash: window.location.hash, referrer: document.referrer, host: window.location.host, userAgent: navigator.userAgent };

let memory = null; // For browsers that won't keep anything.

function kept() {
  if (memory) return memory;
  try {
    memory = JSON.parse(sessionStorage.getItem(KEY) || 'null');
  } catch {
    // Private browsing: it lasts as long as the page does.
  }
  return memory;
}

function keep(at) {
  memory = at;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(at));
  } catch {
    // As above.
  }
  return at;
}

// Someone who took our own advice to open their real browser has been counted already.
const begin = () => keep({ source: visitSource(landed), done: /(^#|&)moved=1(&|$)/.test(landed.hash) ? ['came', 'signin'] : [] });

/** Where this visit came from. */
export const thisVisitSource = () => (kept() || begin()).source;

export function countStep(step) {
  if (typeof window === 'undefined') return;
  const at = kept() || begin();
  if (at.done.includes(step)) return;
  keep({ ...at, done: [...at.done, step] });
  fetch('/api/step', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ step, source: at.source }),
    keepalive: true, // Signing in leaves the page straight away.
  }).catch(() => {});
}

/** The source of the visit someone has just signed in from, once, to go with the account if it's a new one. */
export function takeSignupSource() {
  const at = kept();
  if (!at || !at.done.includes('signin') || at.done.includes('told')) return null;
  keep({ ...at, done: [...at.done, 'told'] });
  return at.source;
}

/** After each rating made before signing in. */
export function countRatings(n) {
  if (n >= 1) countStep('rated');
  if (n >= UNLOCK) countStep('five');
}
