import { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Player from '../../components/Player';
import RatingStrip from '../../components/RatingStrip';
import Score, { Histogram } from '../../components/Score';
import SaveButton from '../../components/SaveButton';
import MoodTap from '../../components/MoodTap';
import AddToList from '../../components/AddToList';
import Similar from '../../components/Similar';
import { Loading } from '../../components/Layout';
import { useToast } from '../../components/Toast';
import { useSignIn } from '../../components/Human';
import { useLibrary } from '../../contexts/LibraryContext';
import { nextInProgramme, recallVideo, rememberVideos } from '../../lib/videoCache';
import { formatDuration, plural, withArticle, yearOf } from '../../lib/format';
import { currentPoll, phaseOf, pollDay, pollName } from '../../lib/polls';
import { BRAND } from '../../lib/brand';

const VALID_ID = /^[a-zA-Z0-9_-]{11}$/;

/** The poll that's taking nominations now, if this video could be one. */
function nominatable(video) {
  const poll = currentPoll();
  if (!poll || phaseOf(poll) !== 'nominations' || !video.publishedAt) return null;
  const at = new Date(video.publishedAt).getTime();
  if (poll.eligibleFrom && at < new Date(poll.eligibleFrom).getTime()) return null;
  if (poll.eligibleUntil && at >= new Date(poll.eligibleUntil).getTime()) return null;
  return poll;
}

export default function Watch() {
  const router = useRouter();
  const id = typeof router.query.id === 'string' ? router.query.id : null;
  const valid = !!id && VALID_ID.test(id);
  const { status } = useSession();
  const lib = useLibrary();
  const toast = useToast();
  const signIn = useSignIn();

  const [details, setDetails] = useState(null);
  const [cached, setCached] = useState(null);
  const [stats, setStats] = useState(null);
  const [ended, setEnded] = useState(false);
  const [favourite, setFavourite] = useState(null);
  const [next, setNext] = useState(null);
  const ratingRef = useRef(null);

  useEffect(() => {
    setEnded(false);
    setDetails(null);
    setStats(null);
    setCached(valid ? recallVideo(id) : null);
    setNext(valid ? nextInProgramme(id) : null);
  }, [id, valid]);

  const loadStats = useCallback(() => {
    if (!valid) return;
    fetch(`/api/video/${id}/stats`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => s && setStats(s))
      .catch(() => {});
  }, [id, valid]);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    fetch('/api/video-details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoIds: [id] }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        const v = body && body.videos && body.videos[0];
        if (!cancelled && v && v.found !== false) {
          setDetails(v);
          rememberVideos([v]);
        }
      })
      .catch(() => {});
    loadStats();
    return () => {
      cancelled = true;
    };
  }, [id, valid, loadStats]);

  useEffect(() => {
    if (!valid || status !== 'authenticated') return;
    fetch('/api/favorites', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => setFavourite(Array.isArray(list) && list.some((f) => f.id === id || f.videoId === id)))
      .catch(() => setFavourite(null));
  }, [id, valid, status]);

  const onEnded = useCallback(() => {
    setEnded(true);
    const panel = ratingRef.current;
    if (panel) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const cell = panel.querySelector('[role="radio"][tabindex="0"]');
      if (cell) setTimeout(() => cell.focus({ preventScroll: true }), 400);
    }
  }, []);

  if (!router.isReady) return <Loading />;

  if (!valid) {
    return (
      <div className="page">
        <div className="empty" style={{ paddingTop: 'var(--s-9)' }}>
          <h1 className="h1">That isn’t a video we can show.</h1>
          <p className="lede">The link may be incomplete. Try searching for it instead.</p>
          <Link href="/search" className="arrow-link">
            Search <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    );
  }

  const known = lib.videoById.get(id);
  const video = { id, ...cached, ...known, ...details };
  const why = cached && cached.why;
  const title = video.title || 'Untitled video';
  const mine = lib.ratingOf(id);
  const metaLine = [video.channel, yearOf(video.publishedAt), formatDuration(video.duration)].filter(Boolean).join(' · ');
  const payload = { id, title: video.title, channel: video.channel, thumbnail: video.thumbnail, category: video.category };

  const onRate = async (score) => {
    if (status !== 'authenticated') {
      signIn();
      return;
    }
    try {
      await lib.rate(payload, score);
      setEnded(false);
      toast(`Saved. You gave it ${withArticle(score)}.`);
      loadStats();
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };

  const onRemove = async () => {
    try {
      await lib.unrate(id);
      toast('Rating removed.');
      loadStats();
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };

  const toggleFavourite = async () => {
    const want = !favourite;
    setFavourite(want);
    try {
      const res = await fetch('/api/favorites', {
        method: want ? 'POST' : 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          want
            ? { videoId: id, videoTitle: video.title, videoChannel: video.channel, videoThumbnail: video.thumbnail }
            : { videoId: id }
        ),
      });
      if (!res.ok) throw new Error('Could not update favourites');
      toast(want ? 'Added to your favourites.' : 'Removed from your favourites.');
    } catch (e) {
      setFavourite(!want);
      toast(e.message, { tone: 'error' });
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/watch/${id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast('Link copied.');
    } catch {
      // Cancelled, or the clipboard isn't available: nothing to say.
    }
  };

  const prompt = ended && !mine;
  const signedIn = status === 'authenticated';
  const sealed = stats && stats.sealed;
  const rated = stats && !sealed && stats.totalRatings > 0;
  // Members see what everyone thought after they've rated, so the crowd
  // doesn't nudge their own score. Visitors who can't rate see it straight away.
  const reveal = (rated || (stats && stats.moodLine)) && (mine || !signedIn);
  const nominate = signedIn && mine >= 8 ? nominatable(video) : null;

  let heading = 'How was it?';
  if (prompt) heading = 'That’s the end. How was it?';
  else if (mine) heading = 'You gave it'; // The strip says the rest: "9 Brilliant".

  let hint = null;
  if (!signedIn) hint = 'Sign in to rate it.';
  else if (!mine && sealed) hint = 'Your rating is your vote.';
  else if (!mine) hint = rated ? 'Rate it to see what everyone else thought.' : 'No one here has rated it yet.';

  return (
    <>
      <Head>
        <title>{`${title} — ${BRAND.name}`}</title>
      </Head>

      <section className="theatre" aria-label="Video">
        <div className="theatre__frame">
          <Player id={id} title={title} onEnded={onEnded} />
        </div>
        <div className="theatre__caption">
          <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">
            Watch on YouTube ↗
          </a>
        </div>
      </section>

      <div className="page">
        <div className="watch">
          <div className="watch__main">
            <h1 className="h1">{title}</h1>
            {metaLine && <p className="meta">{metaLine}</p>}
            {why && <p className="watch__why">{why}</p>}
            {sealed && (
              <p className="watch__poll">
                Nominated for <em>{sealed.category}</em> in{' '}
                <Link className="link" href={`/polls/${sealed.poll}`}>
                  {pollName(BRAND.name)} {sealed.year}
                </Link>
                .
              </p>
            )}
          </div>

          <aside className="watch__aside">
            <div ref={ratingRef} className={`panel${prompt ? ' panel--prompt' : ''}`}>
              <p className="h3">{heading}</p>
              <RatingStrip value={mine} onChange={onRate} size="lg" label={`Rate ${title}`} />
              {hint && <p className="note">{hint}</p>}
              <div className="panel__actions">
                {!mine && <SaveButton video={payload} source="watch" label="Save for later" />}
                <button type="button" className="textbtn" onClick={share}>
                  Share
                </button>
                {mine && signedIn && favourite !== null && (
                  <button type="button" className="textbtn" onClick={toggleFavourite} aria-pressed={favourite}>
                    {favourite ? 'In your favourites' : 'Add to favourites'}
                  </button>
                )}
                {mine && (
                  <button type="button" className="textbtn textbtn--danger" onClick={onRemove}>
                    Remove rating
                  </button>
                )}
                {signedIn && <AddToList videoId={id} hints={payload} />}
              </div>
            </div>

            {nominate && (
              <Link href={`/polls/${nominate.slug}?nominate=${id}`} className="next next--poll">
                <span className="meta">
                  {pollName(BRAND.name)} · nominations close {pollDay(nominate.votingAt, { lastDay: true })}
                </span>
                <span className="next__title">You loved it. Nominate it</span>
              </Link>
            )}

            {sealed && mine && (
              <div className="panel">
                <p className="note">
                  Members’ scores for nominees stay sealed until the results on {pollDay(sealed.until)}, so nobody
                  votes with the crowd.
                </p>
              </div>
            )}

            {reveal && (
              <div className="panel">
                {rated && (
                  <>
                    <Score value={stats.averageRating} size="sm" caption={`from ${plural(stats.totalRatings, 'rating')} here`} />
                    <Histogram distribution={stats.ratingDistribution} mine={mine} />
                  </>
                )}
                {stats.moodLine && (
                  <p className="mood-line">
                    {stats.moodLine}
                    <span className="meta"> · members’ moods</span>
                  </p>
                )}
              </div>
            )}

            {mine && signedIn && stats && (
              <MoodTap
                videoId={id}
                initial={stats.myMoods || []}
                onSaved={(body) => setStats((s) => ({ ...s, moods: body.moods, moodLine: body.moodLine, myMoods: body.myMoods }))}
              />
            )}

            {signedIn && mine >= 8 && <Similar key={id} videoId={id} />}

            {next && (
              <Link href={`/watch/${next.id}`} className="next">
                <span className="meta">
                  Next pick · {next.position} of {next.total}
                </span>
                <span className="next__title">{next.title || 'Untitled video'}</span>
              </Link>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
