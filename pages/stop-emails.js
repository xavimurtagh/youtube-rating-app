import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Loading } from '../components/Layout';
import { BRAND } from '../lib/brand';
import { KIND_WORDS, isEmailKind } from '../lib/email';

/**
 * The page behind "Stop weekly picks" at the foot of an email. It works
 * without signing in, and asks first, because mail scanners open every link.
 */
export default function StopEmails() {
  const router = useRouter();
  const [state, setState] = useState('asking'); // asking | saving | one | all
  const [error, setError] = useState(null);
  if (!router.isReady) return <Loading />;

  const token = typeof router.query.t === 'string' ? router.query.t : '';
  const kind = token.split('.')[1];
  const known = isEmailKind(kind);

  const stop = async (all) => {
    setState('saving');
    setError(null);
    try {
      const res = await fetch(`/api/email/stop?t=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'That didn’t work. Try again in a moment.');
      setState(all ? 'all' : 'one');
    } catch (e) {
      setError(e.message);
      setState('asking');
    }
  };

  const settings = (
    <Link className="link" href="/settings">
      Settings
    </Link>
  );

  return (
    <>
      <Head>
        <title>{`Stop emails — ${BRAND.name}`}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <div className="page page--narrow">
        <header className="page-head" aria-live="polite">
          {state === 'one' || state === 'all' ? (
            <>
              <h1 className="h1">Stopped.</h1>
              <p className="lede">
                {state === 'all' ? `No more emails from ${BRAND.name}.` : `No more ${KIND_WORDS[kind]} by email.`} If you change your mind, it’s in{' '}
                {settings}.
              </p>
            </>
          ) : known ? (
            <>
              <h1 className="h1">Stop {KIND_WORDS[kind]} by email?</h1>
              <p className="lede">Everything else stays as it is.</p>
              <div className="stop-emails">
                <button type="button" className="btn" disabled={state === 'saving'} onClick={() => stop(false)}>
                  Stop {KIND_WORDS[kind]}
                </button>
                <button type="button" className="textbtn" disabled={state === 'saving'} onClick={() => stop(true)}>
                  Stop every email
                </button>
              </div>
              {error && (
                <p className="note" role="alert">
                  {error}
                </p>
              )}
            </>
          ) : (
            <>
              <h1 className="h1">That link isn’t complete.</h1>
              <p className="lede">Try it again from the email, or turn emails off in {settings}.</p>
            </>
          )}
        </header>
      </div>
    </>
  );
}
