import { useEffect, useRef } from 'react';
import Script from 'next/script';
import { useSession } from 'next-auth/react';
import { campaignFromSearch, sourceFromSearch } from '../lib/source';
import { countStep, takeSignupSource } from '../lib/stepCount';

/**
 * Visit counts from Vercel Web Analytics: no cookies, nothing stored in the
 * browser. Its script is served from our own domain once Web Analytics is
 * turned on for the project in Vercel, so it needs no change to the CSP. Only
 * production builds load it. Before anything is sent, the query string is cut
 * back to the utm_ tags, so ids in links (a nominee, a list) aren't recorded.
 */
const INIT = `
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
window.va('beforeSend', function (event) {
  try {
    var url = new URL(event.url);
    var kept = new URLSearchParams();
    url.searchParams.forEach(function (value, key) { if (/^utm_/.test(key)) kept.set(key, value); });
    url.search = kept.toString();
    return Object.assign({}, event, { url: url.toString() });
  } catch (e) { return event; }
});
`;

/** Counts a visitor arriving, and tells the server where a brand-new member came from (lib/source.ts). It ignores older accounts. */
function Arrivals() {
  const { status } = useSession();
  const sent = useRef(false);
  useEffect(() => {
    if (status === 'unauthenticated') countStep('came');
    if (status !== 'authenticated' || sent.current) return;
    const source = takeSignupSource() || sourceFromSearch(window.location.search);
    if (!source) return;
    sent.current = true;
    fetch('/api/signup-source', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source, campaign: campaignFromSearch(window.location.search) }),
    }).catch(() => {});
  }, [status]);
  return null;
}

export default function Analytics() {
  return (
    <>
      <Arrivals />
      {process.env.NODE_ENV === 'production' && (
        <>
          <Script id="va-init" strategy="afterInteractive">
            {INIT}
          </Script>
          <Script id="va" src="/_vercel/insights/script.js" strategy="afterInteractive" />
        </>
      )}
    </>
  );
}
