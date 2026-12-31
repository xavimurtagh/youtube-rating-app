import { useEffect, useState } from 'react';
import { useToast } from './Toast';

/**
 * A quiet offer of an email, where someone would want it: after nominating a
 * video, or at the end of the day's picks. It shows only while emails can be
 * sent, that kind is off, and they haven't said no.
 */

const NO_KEY = 'matinee:noEmail';

function declined(kind) {
  try {
    return (localStorage.getItem(NO_KEY) || '').split(',').includes(kind);
  } catch {
    return false;
  }
}

function decline(kind) {
  try {
    localStorage.setItem(NO_KEY, [...new Set([...(localStorage.getItem(NO_KEY) || '').split(',').filter(Boolean), kind])].join(','));
  } catch {
    // Private browsing: it may ask again another day.
  }
}

/** Turns one kind of email on or off. Answers with every setting as it now stands. */
export async function saveEmail(kind, on) {
  const res = await fetch('/api/email', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ [kind]: on }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'That didn’t save. Try again in a moment.');
  return body;
}

export default function EmailAsk({ kind, children, done }) {
  const toast = useToast();
  const [state, setState] = useState('hidden'); // hidden | asking | saving | done

  useEffect(() => {
    if (declined(kind)) return undefined;
    let gone = false;
    fetch('/api/email', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => !gone && p && p.available && !p[kind] && setState('asking'))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [kind]);

  if (state === 'hidden') return null;
  if (state === 'done') {
    return (
      <p className="email-ask" role="status">
        {done} You can stop them in Settings, or from any email.
      </p>
    );
  }

  const yes = async () => {
    setState('saving');
    try {
      await saveEmail(kind, true);
      setState('done');
    } catch (e) {
      setState('asking');
      toast(e.message, { tone: 'error' });
    }
  };

  return (
    <p className="email-ask">
      <span>{children}</span>{' '}
      <span className="email-ask__answers">
        <button type="button" className="textbtn" disabled={state === 'saving'} onClick={yes}>
          Yes, email me
        </button>
        <button
          type="button"
          className="textbtn"
          disabled={state === 'saving'}
          onClick={() => {
            decline(kind);
            setState('hidden');
          }}
        >
          No thanks
        </button>
      </span>
    </p>
  );
}
