import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { lastCheckFailure, useSignIn } from '../../components/Human';
import { BRAND } from '../../lib/brand';

const MESSAGES = {
  Configuration: 'Sign-in isn’t configured correctly on our side. We’re sorry; please try again later.',
  AccessDenied: 'Access was denied. If you closed the Google window, you can simply try again.',
  Verification: 'That sign-in link has expired or has already been used.',
  HumanCheck: 'We couldn’t confirm you’re a person, so we didn’t make an account. Please try again.',
  TooManySignups: 'A lot of new accounts were made from your network today. Please try again tomorrow.',
  AccountConflict:
    'That email address is tied to a different Google account here, so we can’t sign you in with this one. If you think that’s wrong, get in touch from the Security page.',
  Unverified: 'Google hasn’t verified that email address yet. Verify it with Google, then try again.',
};

export default function AuthError() {
  const router = useRouter();
  const signIn = useSignIn();
  const code = typeof router.query.error === 'string' ? router.query.error : '';
  const [why, setWhy] = useState(null);
  useEffect(() => setWhy(lastCheckFailure()), []);

  return (
    <>
      <Head>
        <title>{`Sign-in problem — ${BRAND.name}`}</title>
      </Head>
      <div className="page">
        <div className="empty" style={{ paddingTop: 'var(--s-9)' }}>
          <p className="label">Sign-in problem</p>
          <h1 className="h1">That didn’t work.</h1>
          <p className="lede">{MESSAGES[code] || 'Something went wrong while signing you in.'}</p>
          {code === 'HumanCheck' && why && (
            <p className="meta">
              The check didn’t finish ({why}). Turning off a blocker or VPN for this site can help. If you run the site:
              see the Setup section on /admin.
            </p>
          )}
          <div className="hero__actions">
            <button type="button" className="btn" onClick={() => signIn({ callbackUrl: '/' })}>
              Try again
            </button>
            <Link href="/" className="arrow-link">
              Back to the start <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
