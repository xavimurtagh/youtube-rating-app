import { useEffect, useState } from 'react';
import Head from 'next/head';
import { BRAND } from '../lib/brand';
import { UNLOCK } from '../lib/starters';

const share = (n, of) => (of > 0 ? `${n} · ${Math.round((n / of) * 100)}%` : '0');

/** How newcomers get on: as far as their picks, and back again the week after. */
function FirstWeeks({ joined, rated, unlocked, settled, cameBack }) {
  return (
    <section className="section">
      <div className="section__head">
        <h2 className="h2">How newcomers get on</h2>
      </div>
      <ol className="tally">
        <li>
          <span>Joined in the last 30 days</span>
          <span className="meta">{joined}</span>
        </li>
        <li>
          <span>Rated something</span>
          <span className="meta">{share(rated, joined)}</span>
        </li>
        <li>
          <span>Got their picks ({UNLOCK} ratings)</span>
          <span className="meta">{share(unlocked, joined)}</span>
        </li>
        <li>
          <span>
            Rated again the week after joining
            <span className="note"> {settled === 0 ? 'Nobody’s been here two weeks yet.' : `Of the ${settled} who joined two to six weeks ago.`}</span>
          </span>
          <span className="meta">{settled === 0 ? '–' : share(cameBack, settled)}</span>
        </li>
      </ol>
    </section>
  );
}

const NAMES = { direct: 'no link we know', friend: 'a friend’s room', card: 'a shared card' };

/** How far visitors get before they join, by where they came from, and how friends' rooms are doing. */
function Steps({ started, bySource, inapp, rooms }) {
  return (
    <>
      <section className="section">
        <div className="section__head">
          <h2 className="h2">Where visitors stop</h2>
          <span className="meta">last 30 days</span>
        </div>
        {bySource.length === 0 ? (
          <p className="meta">Counting starts with the next visitor.</p>
        ) : (
          <table className="step-table">
            <thead>
              <tr>
                <th scope="col">From</th>
                <th scope="col">Came</th>
                <th scope="col">Rated</th>
                <th scope="col">Rated {UNLOCK}</th>
                <th scope="col">Sign-in</th>
                <th scope="col">Joined</th>
              </tr>
            </thead>
            <tbody>
              {bySource.map((s) => (
                <tr key={s.source}>
                  <th scope="row">{NAMES[s.source] || s.source}</th>
                  <td>{s.came}</td>
                  <td>{s.rated}</td>
                  <td>{s.five}</td>
                  <td>{s.signin}</td>
                  <td>{s.joined}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {inapp > 0 && (
          <p className="meta">
            {inapp} tapped sign-in inside an app like Instagram or TikTok, where Google refuses, and were pointed to their own browser.
          </p>
        )}
        {started && <p className="meta">Visits, not people: the same person tomorrow counts again, and so do you when you’re signed out. Counting since {started}.</p>}
      </section>
      <section className="section">
        <div className="section__head">
          <h2 className="h2">Friends’ rooms</h2>
          <span className="meta">last 30 days</span>
        </div>
        <ol className="tally">
          {[
            ['Links sent', rooms.sent],
            ['Rooms visited', rooms.visited],
            ['Got a taste match', rooms.matched],
            ['Sent it back', rooms.returned],
          ].map(([label, n]) => (
            <li key={label}>
              <span>{label}</span>
              <span className="meta">{n}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

const EMAILS = [
  ['seconded', 'Someone else nominated yours too'],
  ['voting', 'Voting is open'],
  ['results', 'The results'],
  ['picks', 'Weekly picks'],
];

/** Whether emails can go, how many want them, and a way to see and try each one. */
function Emails({ missing, counts }) {
  const [state, setState] = useState(null);
  const send = async () => {
    setState('Sending…');
    try {
      const res = await fetch('/api/admin/emails', { method: 'POST' });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setState(body.problem || (body.outcome === 'sent' ? 'Sent. They should reach your inbox in a minute.' : 'They didn’t go.'));
    } catch (e) {
      setState(e.message || 'They didn’t go.');
    }
  };
  const ready = missing.length === 0 && counts;
  return (
    <section className="section">
      <div className="section__head">
        <h2 className="h2">Emails</h2>
        <span className="meta">{ready ? 'set up' : 'not set up'}</span>
      </div>
      {missing.length > 0 && <p className="note">Still to set in Vercel: {missing.join(', ')}. Until then nobody is offered emails.</p>}
      {!counts && <p className="note">The database needs the new tables: run npx prisma db push.</p>}
      <ol className="tally">
        {counts && (
          <>
            <li>
              <span>Want poll news</span>
              <span className="meta">{counts.poll}</span>
            </li>
            <li>
              <span>Want weekly picks</span>
              <span className="meta">{counts.picks}</span>
            </li>
            <li>
              <span>Sent this week</span>
              <span className="meta">{counts.sentWeek}</span>
            </li>
          </>
        )}
        {EMAILS.map(([key, title]) => (
          <li key={key}>
            <span>{title}</span>
            <a className="link" href={`/api/admin/emails?show=${key}`} target="_blank" rel="noopener noreferrer">
              See it
            </a>
          </li>
        ))}
      </ol>
      {missing.length === 0 && (
        <p>
          <button type="button" className="btn btn--small btn--ghost" onClick={send} disabled={state === 'Sending…'}>
            Send me all four
          </button>
        </p>
      )}
      {state && (
        <p className="note" role="status">
          {state}
        </p>
      )}
    </section>
  );
}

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

            {data.emails && <Emails {...data.emails} />}
            {data.steps && <Steps {...data.steps} />}
            {data.firstWeeks && <FirstWeeks {...data.firstWeeks} />}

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
              <p className="meta">Untagged means they joined before we could tell, or in a different browser from the one they arrived in.</p>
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
