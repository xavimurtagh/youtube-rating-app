import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRealBrowser } from './AppBrowser';
import { countStep } from '../lib/stepCount';

/**
 * The browser side of "are you a person?" (Cloudflare Turnstile). Mostly
 * invisible: the widget only shows itself, in a small panel at the foot of
 * the screen, when Cloudflare wants an interaction. Without a site key it
 * does nothing, so development and screenshots never see it.
 */

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

const HumanContext = createContext(async () => true);

let scriptPromise = null;

function loadTurnstile() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('The check could not start')));
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error('The check could not load'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export function HumanProvider({ children }) {
  const holder = useRef(null);
  const [open, setOpen] = useState(false);

  /** Resolves true once a pass for `purpose` ("signup" or "rate") is set. */
  const check = useCallback(async (purpose) => {
    if (!SITE_KEY) return true;
    const turnstile = await loadTurnstile();
    const token = await new Promise((resolve, reject) => {
      const el = document.createElement('div');
      holder.current?.appendChild(el);
      let widget = null;
      const done = (fn, value) => {
        setOpen(false);
        try {
          turnstile.remove(widget);
        } catch {
          // Already gone.
        }
        el.remove();
        fn(value);
      };
      widget = turnstile.render(el, {
        sitekey: SITE_KEY,
        action: purpose,
        appearance: 'interaction-only',
        callback: (t) => done(resolve, t),
        // Cloudflare's code says why (110200: this domain isn't on the widget's
        // hostname list; 110100/110110: the site key is wrong).
        'error-callback': (code) => done(reject, Object.assign(new Error('We couldn’t confirm that. Please try again.'), { code: `turnstile ${code || 'error'}` })),
        'expired-callback': () => done(reject, new Error('That check expired. Please try again.')),
        'before-interactive-callback': () => setOpen(true),
        'after-interactive-callback': () => setOpen(false),
      });
    });
    const res = await fetch('/api/human', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, purpose }),
    });
    if (!res.ok) throw Object.assign(new Error('We couldn’t confirm that. Please try again.'), { code: `server ${res.status}` });
    return true;
  }, []);

  return (
    <HumanContext.Provider value={check}>
      {children}
      {SITE_KEY && (
        <div className={`human${open ? ' human--open' : ''}`} aria-live="polite">
          {open && <p className="human__text">One quick check that you’re a person.</p>}
          <div ref={holder} />
        </div>
      )}
    </HumanContext.Provider>
  );
}

export function useHuman() {
  return useContext(HumanContext);
}

/**
 * Sign in with Google. A new account needs a pass from the check first; for
 * people who already have one it makes no difference, so a failed check never
 * stops the sign-in itself (the server decides).
 */
const CHECK_KEY = 'human:last-failure';

function rememberCheck(code) {
  try {
    if (code) sessionStorage.setItem(CHECK_KEY, String(code).slice(0, 40));
    else sessionStorage.removeItem(CHECK_KEY);
  } catch {
    // Private browsing: nothing to remember.
  }
}

/** Why the last person check failed in this tab, if it did ("turnstile 110200", "server 403"). */
export function lastCheckFailure() {
  try {
    return sessionStorage.getItem(CHECK_KEY);
  } catch {
    return null;
  }
}

export function useSignIn() {
  const check = useHuman();
  const realBrowser = useRealBrowser();
  return useCallback(
    async (options) => {
      countStep('signin');
      // Inside TikTok, Instagram and so on, Google refuses: point to a real browser first.
      if (!(await realBrowser())) return undefined;
      try {
        await check('signup');
        rememberCheck(null);
      } catch (error) {
        // Members who already have an account don't need the pass, so sign-in
        // goes ahead; a new account is refused, and the error page shows why.
        rememberCheck(error && error.code ? error.code : 'no answer');
        console.error('Person check failed:', error && error.code, error && error.message);
      }
      return signIn('google', options);
    },
    [check, realBrowser]
  );
}
