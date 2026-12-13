import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { BRAND } from '../lib/brand';
import { MONTHS } from '../lib/year';
import { moodLabel } from '../lib/moods';
import { plural, withArticle } from '../lib/format';
import { useLibrary } from '../contexts/LibraryContext';
import { SignInPrompt } from '../components/Layout';
import Avatar from '../components/Avatar';
import Still from '../components/Still';
import SharePanel from '../components/SharePanel';

/**
 * Your year, in ratings. Not how long you watched: what you thought. Each
 * part has one job and appears only when there's something true to say.
 */
export default function Year() {
  const router = useRouter();
  const { status } = useSession();
  const lib = useLibrary();
  const [recap, setRecap] = useState(null);
  const [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [origin, setOrigin] = useState('');
  const asked = router.isReady ? router.query.y : undefined;

  useEffect(() => setOrigin(window.location.origin), []);

  useEffect(() => {
    if (status !== 'authenticated' || !router.isReady) return;
    let gone = false;
    fetch(`/api/year${asked ? `?year=${encodeURIComponent(asked)}` : ''}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((body) => !gone && setRecap(body))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [status, router.isReady, asked]);

  // From imported history, if there is any: counted here, never sent anywhere.
  const watched = useMemo(() => {
    if (!recap) return 0;
    return lib.videos.filter((v) => v.watchedAt && new Date(v.watchedAt).getUTCFullYear() === recap.year).length;
  }, [lib.videos, recap]);

  if (status === 'unauthenticated') {
    return <SignInPrompt title="Sign in to see your year." body="Every rating you gave, and what it says about you." />;
  }
  if (failed) {
    return (
      <div className="page page--narrow">
        <p className="lede">Your year didn’t load. Try again in a moment.</p>
      </div>
    );
  }
  if (!recap) {
    return (
      <div className="page page--narrow">
        <p className="note">Adding up your year…</p>
      </div>
    );
  }

  const y = recap.year;
  const host = origin.replace(/^https?:\/\//, '');

  return (
    <>
      <Head>
        <title>{`Your ${y} — ${BRAND.name}`}</title>
      </Head>
      <div className="page page--narrow year">
        <header className="page-head">
          <p className="label">Your year</p>
          <h1 className="h1">
            Your {y}, <em>in ratings</em>
          </h1>
          <p className="lede">
            Not how long you watched. What you thought.
          </p>
        </header>

        {recap.count === 0 ? (
          <section className="section stack">
            <p className="lede">
              Nothing rated in {y} yet. Rate a few of the videos you loved this year and this page fills in.
            </p>
            <p>
              <Link className="arrow-link" href="/diary?tab=history">
                Start from your history <span aria-hidden="true">→</span>
              </Link>
            </p>
          </section>
        ) : (
          <>
            <section className="year__part">
              <p className="year__big">{recap.count}</p>
              <p className="h3">{recap.count === 1 ? 'video rated' : 'videos rated'}</p>
              {watched > recap.count && (
                <p className="note">
                  Your history says you watched {plural(watched, 'video')} this year. These are the ones you thought
                  worth a score.
                </p>
              )}
            </section>

            {recap.type && (
              <section className="year__part">
                <p className="label">What kind of rater you were</p>
                <h2 className="h2">
                  <em>{recap.type.name}</em>
                </h2>
                <p className="lede">{recap.type.line}</p>
                <Spread distribution={recap.distribution} />
                <p className="note">Your average: {recap.average}.</p>
              </section>
            )}

            {recap.top.length > 0 && (
              <section className="year__part">
                <p className="label">{recap.top.every((t) => t.score === 10) ? 'Your 10s' : 'Your favourites'}</p>
                <ol className="year__list">
                  {recap.top.map((t) => (
                    <li key={t.videoId}>
                      <Link href={`/watch/${t.videoId}`} className="year__item">
                        <span className="year__still">
                          <Still id={t.videoId} title={t.title} size="sm" />
                        </span>
                        <span>
                          <span className="year__title">{t.title}</span>
                          <span className="meta">
                            {t.channel} · you gave it {withArticle(t.score)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {recap.hotTake && (
              <section className="year__part">
                <p className="label">Your hot take</p>
                <h2 className="h2">
                  You gave <Link className="link" href={`/watch/${recap.hotTake.videoId}`}>{recap.hotTake.title}</Link>{' '}
                  {withArticle(recap.hotTake.yours)}.
                </h2>
                <p className="lede">
                  Everyone else: {recap.hotTake.theirs}, across {plural(recap.hotTake.count, 'rating')}.{' '}
                  {recap.hotTake.gap > 0 ? 'They’ll come round.' : 'Someone had to say it.'}
                </p>
              </section>
            )}

            {recap.early.length > 0 && (
              <section className="year__part">
                <p className="label">You called it</p>
                <h2 className="h2">
                  You loved {recap.early.length === 1 ? 'this' : 'these'} <em>before most people found {recap.early.length === 1 ? 'it' : 'them'}</em>
                </h2>
                <ul className="year__list">
                  {recap.early.map((e) => (
                    <li key={e.videoId}>
                      <Link href={`/watch/${e.videoId}`} className="year__item">
                        <span className="year__still">
                          <Still id={e.videoId} title={e.title} size="sm" />
                        </span>
                        <span>
                          <span className="year__title">{e.title}</span>
                          <span className="meta">
                            {plural(e.after, 'member')} rated it after you, averaging {e.average}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {recap.channel && (
              <section className="year__part">
                <p className="label">Your channel of the year</p>
                <h2 className="h2">{recap.channel.channel}</h2>
                <p className="lede">
                  You rated {plural(recap.channel.count, 'of their videos', 'of their videos')}, averaging{' '}
                  {recap.channel.average}.
                </p>
              </section>
            )}

            {(recap.month || recap.mood) && (
              <section className="year__part year__pair">
                {recap.month && (
                  <div>
                    <p className="label">Your busiest month</p>
                    <p className="h2">{MONTHS[recap.month.month]}</p>
                    <p className="note">{plural(recap.month.count, 'rating')}</p>
                  </div>
                )}
                {recap.mood && (
                  <div>
                    <p className="label">Your mood of the year</p>
                    <p className="h2">
                      <em>{moodLabel(recap.mood.mood)}</em>
                    </p>
                    <p className="note">Tagged {plural(recap.mood.count, 'time')}</p>
                  </div>
                )}
              </section>
            )}

            {recap.twin && (
              <section className="year__part">
                <p className="label">Your taste twin</p>
                <div className="year__twin">
                  <Avatar name={recap.twin.name} src={recap.twin.avatar} size="lg" />
                  <div>
                    <h2 className="h2">
                      <Link className="link" href={`/profile/${recap.twin.id}`}>
                        {recap.twin.name}
                      </Link>
                    </h2>
                    <p className="lede">
                      A {recap.twin.match}% match, across {plural(recap.twin.common, 'video')} you both rated.
                    </p>
                  </div>
                </div>
              </section>
            )}

            <section className="year__part">
              <p className="label">Before the year’s out</p>
              <p className="lede">
                {recap.nominations > 0
                  ? `You’ve nominated ${plural(recap.nominations, 'video')} for the best of ${y}.`
                  : `The best of ${y} is being chosen by members now.`}{' '}
                Choose <Link className="link" href="/five">your five</Link>, or{' '}
                <Link className="link" href={`/polls/${y}`}>
                  {recap.nominations > 0 ? 'put your favourites in order' : 'nominate your favourites'}
                </Link>
                .
              </p>
            </section>

            <section className="year__part">
              {sharing ? (
                <SharePanel
                  heading={`My ${y}, in ratings`}
                  note="Your card, drawn here. Only what’s on it is shared."
                  url={origin || ''}
                  shareText={`My ${y}, in ratings.`}
                  card={{ kind: 'year', brand: BRAND.name, host, recap: cardRecap(recap) }}
                  fileName={`my-${y}.png`}
                  onClose={() => setSharing(false)}
                />
              ) : (
                <button type="button" className="btn" onClick={() => setSharing(true)}>
                  Make your card
                </button>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}

/** Only what the card draws. */
function cardRecap(r) {
  return {
    year: r.year,
    count: r.count,
    type: r.type,
    top: r.top.slice(0, 3).map((t) => ({ title: t.title, score: t.score })),
    hotTake: r.hotTake && { title: r.hotTake.title, yours: r.hotTake.yours, theirs: r.hotTake.theirs },
  };
}

/** How you used the scale: ten hairline bars, one to ten. */
function Spread({ distribution }) {
  const counts = Array.from({ length: 10 }, (_, i) => distribution[i + 1] || 0);
  const max = Math.max(1, ...counts);
  return (
    <div className="year__spread" aria-label="How often you gave each score, one to ten">
      {counts.map((c, i) => (
        <span key={i} className="year__bar">
          <span className="year__fill" style={{ height: `${Math.round((c / max) * 100)}%` }} />
          <span className="year__n">{i + 1}</span>
        </span>
      ))}
    </div>
  );
}
