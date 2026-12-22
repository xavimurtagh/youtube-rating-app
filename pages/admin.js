import { useEffect, useState } from 'react';
import Head from 'next/head';
import { BRAND } from '../lib/brand';

/** For admins: who's joining, and from where. Everyone else sees nothing here. */
export default function Admin() {
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    fetch('/api/admin/overview')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        setData(d);
        setState('ready');
      })
      .catch(() => setState('none'));
  }, []);

  const peak = data ? Math.max(1, ...data.byDay.map((d) => d.count)) : 1;

  return (
    <>
      <Head>
        <title>{`Admin — ${BRAND.name}`}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <div className="page">
        <header className="page-head">
          <h1 className="h1">Admin</h1>
          {state === 'none' && <p className="lede">Nothing here.</p>}
          {state === 'ready' && (
            <p className="lede">
              {data.joined30 === 1 ? 'One person joined' : `${data.joined30} people joined`} in the last 30 days.
            </p>
          )}
        </header>

        {state === 'ready' && (
          <>
            <p className="stats">
              <span><b>{data.totals.members}</b>members</span>
              <span><b>{data.totals.ratingsWeek}</b>ratings this week</span>
              <span><b>{data.totals.fives}</b>fives made</span>
              <span><b>{data.totals.lists}</b>lists</span>
              <span><b>{data.totals.nominations}</b>nominations</span>
            </p>

            {data.setup && (
              <section className="section">
                <div className="section__head">
                  <h2 className="h2">Setup</h2>
                  <span className="meta">checked just now</span>
                </div>
                <ol className="tally">
                  <li>
                    <span>
                      Shared rate limits (Upstash)
                      {data.setup.sharedLimits.problem && <span className="note"> {data.setup.sharedLimits.problem}</span>}
                    </span>
                    <span className="meta">
                      {data.setup.sharedLimits.state === 'working'
                        ? `working · ${data.setup.sharedLimits.via} · ${data.setup.sharedLimits.ms} ms`
                        : data.setup.sharedLimits.state === 'off'
                          ? 'not set up'
                          : 'set up, but failing'}
                    </span>
                  </li>
                  <li>
                    <span>
                      The “are you a person?” check (Turnstile)
                      {data.setup.turnstile.problem && <span className="note"> {data.setup.turnstile.problem}</span>}
                      {data.setup.turnstile.state === 'working' && data.setup.host && (
                        <span className="note"> Make sure {data.setup.host} is on the widget’s hostname list in Cloudflare.</span>
                      )}
                    </span>
                    <span className="meta">
                      {data.setup.turnstile.state === 'working' ? 'secret key works' : data.setup.turnstile.state === 'off' ? 'not set up' : 'failing'}
                    </span>
                  </li>
                  <li>
                    <span>The daily refresh (CRON_SECRET)</span>
                    <span className="meta">{data.setup.cron ? 'set up' : 'not set up'}</span>
                  </li>
                  <li>
                    <span>The site’s address (NEXTAUTH_URL)</span>
                    <span className="meta">{data.setup.siteUrl || 'not set'}</span>
                  </li>
                </ol>
              </section>
            )}

            <section className="section">
              <div className="section__head">
                <h2 className="h2">Where they came from</h2>
                <span className="meta">last 30 days</span>
              </div>
              <ol className="tally">
                {data.bySource.length === 0 && <li className="meta">Nobody yet.</li>}
                {data.bySource.map((s) => (
                  <li key={s.source}>
                    <span>{s.source}</span>
                    <span className="meta">{s.count}</span>
                  </li>
                ))}
              </ol>
              <p className="meta">Untagged means they arrived without a tagged link, or signed up on a later page.</p>
            </section>

            {data.byCampaign?.length > 0 && (
              <section className="section">
                <div className="section__head">
                  <h2 className="h2">Which posts brought them</h2>
                  <span className="meta">last 30 days</span>
                </div>
                <ol className="tally">
                  {data.byCampaign.map((c) => (
                    <li key={c.campaign}>
                      <span>{c.campaign}</span>
                      <span className="meta">{c.count}</span>
                    </li>
                  ))}
                </ol>
                <p className="meta">From the word after utm_campaign on the link, like ?utm_campaign=tier.</p>
              </section>
            )}

            <section className="section">
              <div className="section__head">
                <h2 className="h2">New members by day</h2>
                <span className="meta">last 14 days, UTC</span>
              </div>
              <ol className="tally tally--days">
                {data.byDay.map((d) => (
                  <li key={d.day}>
                    <span className="meta">{d.day.slice(5)}</span>
                    <span className="tally__bar" style={{ '--w': `${(d.count / peak) * 100}%` }} aria-hidden="true" />
                    <span className="meta">{d.count}</span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
    </>
  );
}
